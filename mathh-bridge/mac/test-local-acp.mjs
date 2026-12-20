// Проверка реальной политики macOS. Никаких внешних серверов или данных пользователя.
import {mkdtemp,writeFile,readFile,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {localAdapter} from '../local-acp.mjs';
import {execute} from '../server.mjs';

const dir=await realpath(await mkdtemp(join(tmpdir(),'mathh-sandbox-test-')));
const source=join(dir,'client.c'),file=join(dir,'Agent test'),registry=join(dir,'agents.json');
await writeFile(source,String.raw`
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/socket.h>
#include <netinet/in.h>
#include <errno.h>
int main(){
  char line[8192];
  if (getenv("MATHH_PRIVATE_TEST") || !access("/etc/passwd", R_OK) || !access("/bin/sh", R_OK)) return 3;
  int sock = socket(AF_INET, SOCK_STREAM, 0);
  struct sockaddr_in local = {.sin_family=AF_INET,.sin_port=htons(1),.sin_addr.s_addr=htonl(INADDR_LOOPBACK)};
  if(sock>=0 && (!connect(sock,(void*)&local,sizeof(local)) || (errno!=EPERM && errno!=EACCES)))return 4;
  if(fork()>=0)return 5;
  while(fgets(line,sizeof(line),stdin)){
    if(strstr(line,"initialize"))puts("{\"jsonrpc\":\"2.0\",\"id\":1,\"result\":{\"protocolVersion\":1}}");
    if(strstr(line,"session/new"))puts("{\"jsonrpc\":\"2.0\",\"id\":2,\"result\":{\"sessionId\":\"test\"}}");
    if(strstr(line,"session/prompt")){
      puts("{\"jsonrpc\":\"2.0\",\"method\":\"session/update\",\"params\":{\"sessionId\":\"test\",\"update\":{\"sessionUpdate\":\"agent_message_chunk\",\"content\":{\"type\":\"text\",\"text\":\"OK\"}}}}");
      puts("{\"jsonrpc\":\"2.0\",\"id\":3,\"result\":{\"stopReason\":\"end_turn\"}}");
    }
    fflush(stdout);
  }
  return 0;
}`);
execFileSync('/usr/bin/cc',[source,'-o',file]);
const id=createHash('sha256').update(await readFile(file)).digest('hex');
const register=active=>writeFile(registry,JSON.stringify({entries:[{id,file,label:'Agent test'}],active}));
await register(id);
process.env.MATHH_PRIVATE_TEST='private';
const signal=AbortSignal.timeout(8000);
const adapter=await localAdapter(false,registry,signal);
const profile=await adapter.inspect(signal);
let text='';
await execute(adapter,profile,{tools:[],messages:[{role:'system',content:'Тест'},{role:'user',content:'Тест'}]},e=>text+=e.text||'',signal);
assert.equal(text,'OK');
await register('disabled');
await assert.rejects(adapter.inspect(signal),/изменились/);
await register(id);
await writeFile(file,'changed');
await assert.rejects(adapter.inspect(signal),/изменились/);
console.log('Нативный ACP по stdio · sandbox-exec, запрет чтения, сети, fork и переменных окружения, смена программы и отпечатка — готово');
