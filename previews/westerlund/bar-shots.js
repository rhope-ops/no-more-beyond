// The picture of the bar (tools/rooms/fac_spc_bar.py) and where the heads are in it, 0 to 1. No picture: the station has no bar, and Raein waits in the crew hall
export const BAR = {
  src: 'stills/guild/bar.jpg', heads: { tamune: [.348, .405], raein: [.545, .368], brenwyn: [.760, .465], koa: [.068, .525] }, names: { tamune: [.320, .235], raein: [.520, .210], brenwyn: [.750, .335], koa: [.072, .385] },
  cuts: { corner: { src: 'stills/guild/bar-corner.webp', box: [0, .14, .24, .78] } },
};
export const OPEN = !!BAR && new URLSearchParams(globalThis.location?.search).has('bar'); // guild.html?bar, until its people look like people
