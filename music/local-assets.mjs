// A FileList adapter for the future Claude artifact; no private Site URLs required.
export function localAssetFetcher(files,{fallback=null}={}){
 const byName=new Map();for(const file of files){if(byName.has(file.name))throw Error('Duplicate local asset filename: '+file.name);byName.set(file.name,file)}
 return async(url,options)=>{const name=decodeURIComponent(new URL(url,'http://localhost/').pathname.split('/').at(-1)),file=byName.get(name);
  if(!file){if(fallback)return fallback(url,options);throw Error('Select the audio folder containing '+name)}
  if(options?.signal?.aborted)throw new DOMException('Cancelled','AbortError');
  return {ok:true,headers:{get:()=>file.type||'audio/flac'},arrayBuffer:()=>file.arrayBuffer(),json:async()=>JSON.parse(await file.text())};
 };
}
