/* Omniversal Tuner hook. tools/build_tuner.py inserts this into the Tuner's copy of the game (game/index.html), right
   after catalog.js, so the Tuner's GAME overrides are in place before any other script reads GAME. The real game never
   loads this file. */
(function(){try{var O=window.parent!==window&&window.parent.OMNI;if(O&&O.onCatalog)O.onCatalog(window)}catch(e){}})();
