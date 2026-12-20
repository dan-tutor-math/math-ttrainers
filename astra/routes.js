const key=account=>'mathh:ai-route:v1:'+account;
export function routeMode(account){
  try{
    const mode=localStorage.getItem(key(account));
    return ['local','auto'].includes(mode)?mode:'selected';
  }catch{return 'local';}
}
export function setRouteMode(account,mode){
  if(!['local','auto','selected'].includes(mode))throw Error('Выберите режим.');
  localStorage.setItem(key(account),mode);
}
export function allowRemote(account){
  if(routeMode(account)==='local')throw Error('Доступна только локальная модель. Проверьте подключение к Mac или измените режим в «Память и устройства».');
}
