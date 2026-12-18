const params = new URLSearchParams(location.search)
const kind = params.get('kind')
const ref = params.get('board')
const names = { board: 'Демодоска', bank: 'Демобанк', call: 'Демовстреча' }
const label = params.get('label') || ''
const manual = params.has('sideLayout')
document.title = label ? names[kind] + ' · ' + label : names[kind]
document.querySelector('h1').textContent = document.title
const status = document.querySelector('#status')
const tasks = document.querySelector('#tasks')
const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
function button(text, action) {
  const b = document.createElement('button')
  b.textContent = text
  b.onclick = action
  document.querySelector('#actions').append(b)
  return b
}

if (kind === 'board') {
  canvas.hidden = false
  let counter = 0
  ctx.lineWidth = 3
  ctx.strokeStyle = '#273363'
  ctx.font = '32px system-ui'
  ctx.fillStyle = '#273363'
  ctx.fillText(label, 30, 55)
  canvas.onpointerdown = event => {
    canvas.setPointerCapture(event.pointerId)
    ctx.beginPath()
    ctx.moveTo(event.offsetX * canvas.width / canvas.clientWidth, event.offsetY * canvas.height / canvas.clientHeight)
  }
  canvas.onpointermove = event => {
    if (!canvas.hasPointerCapture(event.pointerId)) return
    ctx.lineTo(event.offsetX * canvas.width / canvas.clientWidth, event.offsetY * canvas.height / canvas.clientHeight)
    ctx.stroke()
  }
  button('Добавить отметку', () => ctx.fillText(String(++counter), 30 + counter * 30, 110))
  const host = BoardLink.createHost({
    state: () => ({ board: label, student: label }),
    isBusy: () => false,
    ask: () => Promise.resolve(false),
    insert(payload) {
      const row = document.createElement('li')
      row.textContent = String(payload.text)
      tasks.append(row)
      ctx.fillText(row.textContent, 30, 150 + tasks.childElementCount * 32)
      return true
    },
  })
  host.setBoard(ref)
  // В наборе демонстрации нет аккаунта и кодов удалённых устройств.
  host.linkLocalPanel(null);
} else if (kind === 'bank') {
  let client
  const send = button('Отправить пример', async () => {
    send.disabled = true
    const result = await client.send('add-task', { text: 'Решите уравнение 2x + 4 = 12' })
    status.textContent = result === 'ok' ? 'Задание добавлено' : 'Доска не приняла задание'
    send.disabled = !client.state().online
  })
  client = BoardLink.createClient({
    boardId: ref, exactBoard: !manual, manual,
    onChange(state) {
      send.disabled = !state.online || !!state.placing || !!state.waiting
      status.textContent = state.paired
        ? (state.online ? 'Подключено к доске «' + state.boardName + '»' : 'Доска «' + state.boardName + '» недоступна. Откройте её снова.')
        : manual ? 'Выберите доску' : 'Откройте целевую доску из Mathh Side'
    },
  })
  if (manual) {
    const choices = button('Выбрать доску', showChoices)
    const list = document.createElement('div')
    choices.after(list)
    function showChoices() {
      list.replaceChildren()
      const links = client.links()
      if (!links.length) {
        list.textContent = 'Сначала откройте демодоску из Mathh Side.'
        return
      }
      for (const link of links) {
        const option = document.createElement('button')
        option.textContent = link.board
        option.onclick = () => {
          if (!client.use(link.key)) return
          const url = new URL(location.href)
          url.searchParams.set('board', link.boardId)
          history.replaceState(null, '', url)
          list.replaceChildren()
        }
        list.append(option)
      }
    }
  }
} else if (kind === 'call') {
  const video = document.querySelector('video')
  let sender
  let receiver
  let frameCheck
  function watchFirstFrame() {
    const started = Date.now()
    const sample = Object.assign(document.createElement('canvas'), { width: 32, height: 18 })
    const pixels = sample.getContext('2d', { willReadFrequently: true })
    clearInterval(frameCheck)
    frameCheck = setInterval(() => {
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        pixels.drawImage(video, 0, 0, sample.width, sample.height)
        const data = pixels.getImageData(0, 0, sample.width, sample.height).data
        if (data.some((value, i) => i % 4 !== 3 && value > 12)) {
          status.textContent = 'Кадр получен в локальной WebRTC-паре'
          clearInterval(frameCheck)
          return
        }
      }
      if (Date.now() - started > 3500) status.textContent = 'Кадр пока не виден. Поднимите доску или заново выберите её вкладку.'
    }, 350)
  }
  const start = button('Показать вкладку доски', async () => {
    start.disabled = true
    status.textContent = 'Выберите вкладку демодоски в Chrome.'
    try {
      // На Retina три потока исходного разрешения перегружают локальный стенд.
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 15, max: 20 } },
        audio: false,
      })
      const track = stream.getVideoTracks()[0]
      if (track.getSettings().displaySurface !== 'browser') {
        track.stop()
        throw new Error('Для демопроверки нужна вкладка Chrome.')
      }
      track.addEventListener('ended', finish)
      sender = new RTCPeerConnection()
      receiver = new RTCPeerConnection()
      const a = sender, b = receiver
      const local = [], remote = []
      a.onicecandidate = event => { if (event.candidate) local.push(event.candidate) }
      b.onicecandidate = event => { if (event.candidate) remote.push(event.candidate) }
      b.ontrack = event => {
        video.srcObject = event.streams[0]
        video.hidden = false
      }
      a.addTrack(track, stream)
      await a.setLocalDescription(await a.createOffer())
      await b.setRemoteDescription(a.localDescription)
      await b.setLocalDescription(await b.createAnswer())
      await a.setRemoteDescription(b.localDescription)
      a.onicecandidate = event => { if (event.candidate) void b.addIceCandidate(event.candidate) }
      b.onicecandidate = event => { if (event.candidate) void a.addIceCandidate(event.candidate) }
      await Promise.all([...local.map(c => b.addIceCandidate(c)), ...remote.map(c => a.addIceCandidate(c))])
      status.textContent = 'Ждём кадр на принимающей стороне…'
      watchFirstFrame()
    } catch (error) {
      finish()
      status.textContent = 'Демонстрация остановлена. ' + error.message
    }
  })
  function finish() {
    clearInterval(frameCheck)
    sender?.getSenders().forEach(item => item.track?.stop())
    sender?.close()
    receiver?.close()
    video.hidden = true
    video.srcObject = null
    start.disabled = false
    status.textContent = 'Демонстрация остановлена'
  }
  button('Остановить показ', finish)
  status.textContent = 'Локальная проверка демонстрации без звонка ученику'
}
