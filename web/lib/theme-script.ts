/** Runs before paint so the stored theme never flashes. */
export const themeScript = `(function(){try{var d=document.documentElement,t=localStorage.getItem("gage.theme");d.dataset.theme=t==="light"?"light":"dark";if(localStorage.getItem("gage.motion")==="reduced")d.dataset.motion="reduced"}catch(e){}})()`;
