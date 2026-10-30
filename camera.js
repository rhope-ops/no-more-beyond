/* Actual health damage, bounded three-second window, smooth record-DPS camera. */
let cameraZoom=1,cameraTarget=1,dps=0,peakDps=0,dpsTime=0,dpsSlot=0,dpsStep=0,dpsSum=0,damagePending=0,viewTerrainBand=0,distantHiveTimer=0;
const damageBins=new Float64Array(Math.round(GAME.camera.dpsWindow*10));
function resetCamera(){cameraZoom=cameraTarget=1;dps=peakDps=dpsTime=dpsSlot=dpsStep=dpsSum=damagePending=viewTerrainBand=0,distantHiveTimer=0;damageBins.fill(0);hudText('dps-value','0');}
function damageEnemy(e,amount){if(e.hp<=0||amount<=0)return;const dealt=Math.min(e.hp,amount);if(Number.isFinite(dealt))damagePending+=dealt;e.hp-=amount;}

function updateCamera(dt){if(state!=='play')return;let previous=cameraZoom;cameraZoom+=(cameraTarget-cameraZoom)*(1-Math.exp(-dt*1.3));if(Math.abs(cameraZoom-cameraTarget)<.0001)cameraZoom=cameraTarget;if(Math.abs(previous-cameraZoom)>.000001)floorDirty=true;let band=Math.max(0,Math.min(4,Math.floor((1/cameraZoom-1)*.8)));if(band!==viewTerrainBand){viewTerrainBand=band;terrainChunk='';}}
function screenCamera(){ctx.translate(W/2,H/2);ctx.scale(cameraZoom,cameraZoom);ctx.translate(-W/2,-H/2)}


