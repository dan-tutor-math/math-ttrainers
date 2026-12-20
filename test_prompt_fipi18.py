"""ОГЭ №18: 154 задания, 12 генераторов, рисунки и переход после банка."""
from playwright.sync_api import sync_playwright
from fipi_test_utils import numeric_bank,server,page
COUNTS={'fipi18_'+g:12 for g in ('parallelogram_area','trapezoid_area','triangle_midline','rhombus_area','triangle_area','triangle_long_leg','trapezoid_midline','rhombus_diagonal','point_distance')}
COUNTS.update(fipi18_triangle_ratio=8,fipi18_circle_ratio=15,fipi18_figure_length=23)

def check_grid_generators(p):
    bad = p.evaluate('''() => {
      const problems = [];
      for (const [kind, generate] of Object.entries(GeometryFigures.gridGenerators)) {
        const seen = new Set();
        for (let i = 0; i < 100; i++) {
          const task = generate(), container = document.createElement('div');
          container.innerHTML = task.prompt;
          const svg = container.querySelector('.geom-figure');
          const cell = Number([...svg.firstElementChild.getAttribute('d').matchAll(/M(\\d+) 0V/g)][1][1]);
          const values = el => Array.from(el?.points || [], ({x, y}) => [x / cell, y / cell]);
          const pts = values(svg.querySelector('polygon'));
          const roundMarks = [...svg.querySelectorAll('circle')];
          const center = c => [+c.getAttribute('cx') / cell, +c.getAttribute('cy') / cell];
          const dist = ([x, y], [X, Y]) => Math.hypot(x - X, y - Y);
          let expected;
          switch (kind) {
            case 'triangle_ratio': {
              const m = center(roundMarks[0]);
              if (m[1] !== pts[1][1] || m[1] !== pts[2][1] || !(pts[1][0] < m[0] && m[0] < pts[2][0])) {
                problems.push([kind, 'M не на стороне']);
              }
              expected = dist(m, pts[2]) / dist(m, pts[1]);
              break;
            }
            case 'parallelogram_area': expected = dist(pts[0], pts[1]) * (pts[2][1] - pts[0][1]); break;
            case 'trapezoid_area': expected = (dist(pts[0], pts[1]) + dist(pts[2], pts[3])) / 2 * (pts[2][1] - pts[0][1]); break;
            case 'trapezoid_midline': expected = (dist(pts[0], pts[1]) + dist(pts[2], pts[3])) / 2; break;
            case 'triangle_midline': expected = dist(pts[0], pts[2]) / 2; break;
            case 'triangle_area': expected = dist(pts[0], pts[2]) * (pts[0][1] - pts[1][1]) / 2; break;
            case 'triangle_long_leg': expected = Math.max(dist(pts[0], pts[1]), dist(pts[1], pts[2])); break;
            case 'rhombus_area': expected = dist(pts[0], pts[2]) * dist(pts[1], pts[3]) / 2; break;
            case 'rhombus_diagonal': expected = Math.max(dist(pts[0], pts[2]), dist(pts[1], pts[3])); break;
            case 'point_distance': expected = dist(...roundMarks.map(center)); break;
            case 'figure_length': {
              const [A, B] = values(svg.querySelector('polyline')), [P, Q, R] = pts;
              const onLine = (a, b, c) => (b[0]-a[0])*(c[1]-a[1]) === (b[1]-a[1])*(c[0]-a[0]);
              if (A[0] !== B[0] || !onLine(P, Q, A) || !onLine(P, R, B)) problems.push([kind, 'подобная фигура']);
              expected = dist(A, B);
              break;
            }
            case 'circle_ratio': expected = (+roundMarks[0].getAttribute('r') / +roundMarks[1].getAttribute('r')) ** 2; break;
          }
          if (!Number.isInteger(expected) || expected <= 0 || expected !== task.correctValue || !task.lines.length) {
            problems.push([kind, expected, task.correctValue]); break;
          }
          seen.add(expected);
        }
        if (seen.size < 3) problems.push([kind, 'мало различных ответов']);
      }
      return problems;
    }''')
    assert not bad, bad

def run():
    with server(9231) as base,sync_playwright() as pw:
        b=pw.chromium.launch();numeric_bank(b,base,'oge15_18','OGE18_FIPI',154,COUNTS,'')
        ctx,p,errors=page(b,base,'oge15_18',375)
        bad=p.evaluate('''async()=>{const bad=[];const urls=[...new Set(OGE18_FIPI.tasks.flatMap(t=>[...t.prompt.matchAll(/src="([^"]+)"/g)].map(m=>m[1])))];await Promise.all(urls.map(src=>new Promise(resolve=>{const i=new Image();i.onload=()=>{if(!i.naturalWidth)bad.push(src);resolve()};i.onerror=()=>{bad.push(src);resolve()};i.src=src})));return bad}''')
        assert not bad,bad
        bad=p.evaluate('''()=>{const bad=[];for(const t of OGE18_FIPI.tasks){curMode=t.g;curTask={...fipiTask(t),fipi:t.fipi};renderCurrentTask();els.explainBox.innerHTML=curTask.explain;els.explainBox.style.display='block';if(document.documentElement.scrollWidth>innerWidth+1)bad.push(t.fipi);}return bad}''')
        assert not bad,bad
        check_grid_generators(p)
        assert not p.evaluate('''modes => {
          const bad = [];
          for (const id of modes) {
            els.backBtn.click();
            document.querySelector(`.mode-card[data-id="${id}"]`).click();
            if (!curTask.fipi || curTask.basedOnFipi) bad.push([id, 'первый из банка']);
            for (const task of ALL_MODES.find(m => m.id === id).fipiList) FipiMix.markDone(FIPI_PAGE, id, task);
            newTask();
            if (!curTask.basedOnFipi || curTask.fipi || !curTask.fipiNotice || !els.questionPromptText.querySelector('svg.geom-figure')) bad.push([id, 'переход']);
            els.answerInput.value = String(curTask.correctValue);
            submitInputAnswer();
            if (!taskAnswered || !els.answerInput.classList.contains('good')) bad.push([id, 'ответ']);
          }
          return bad;
        }''', list(COUNTS))
        p.click('#cornerTypesBtn')
        assert '8+ заданий' in p.locator('.mode-card[data-id="fipi18_triangle_ratio"]').inner_text()
        p.click('#fipiFilter .fm-btn');p.locator('.fm-pop input[data-k="fipi"]').uncheck()
        assert p.locator('.mode-card[data-id^="fipi18_"]').count()==12
        p.locator('.mode-card[data-id="fipi18_triangle_ratio"]').click()
        assert p.evaluate('curTask.basedOnFipi && !curTask.fipi')
        p.evaluate("localStorage.setItem('fipiMix:filter', JSON.stringify({fipi:true,own:false}));newTask()")
        assert p.evaluate('!!curTask.fipi && curTask.fipiCycle')
        assert not errors,errors
        ctx.close();b.close()
    print('№18: 154 задания банка, 1200 генераций сверены по сетке, 12 переходов — готово')
if __name__=='__main__':run()
