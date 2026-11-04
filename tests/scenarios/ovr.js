__equivReset();fresh();equip();p.ovrOwned=true; // OVR is a drafted card after T25 (D14/D15)
p.inv=1e9;p.nvn=1e6;targetRing(6);
check(liveActivateOVR(),'OVR activation');snapshot('ovr/activated',{speed:num(liveWorldSpeed()),hud:liveSnapshot()});
keys.KeyD=true;cast('BLK');step(30);snapshot('ovr/dilation',{speed:num(liveWorldSpeed()),hud:liveSnapshot()});
step(100);keys.KeyD=false;check(!liveOVR.active,'OVR collapse');snapshot('ovr/collapse',{hud:liveSnapshot()});
step(380);check(liveOVR.ready,'OVR recharge');snapshot('ovr/recharged',{hud:liveSnapshot()});
