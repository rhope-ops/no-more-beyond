// The picture of the bar (tools/rooms/fac_spc_bar.py) and where the heads are in it, 0 to 1. No picture: the station has no bar, and Raein waits in the crew hall
export const BAR = {
  src: 'stills/guild/bar.jpg', heads: { tamune: [.379, .391], raein: [.5375, .353], brenwyn: [.7125, .378], koa: [.069, .372] }, names: { tamune: [.31, .235], raein: [.485, .215], brenwyn: [.735, .255], koa: [.056, .250] },
  cuts: { corner: { src: 'stills/guild/bar-corner.webp', box: [0, .14, .24, .78] } },
};
export const OPEN = !!BAR && new URLSearchParams(globalThis.location?.search).has('bar'); // guild.html?bar, until its people look like people
