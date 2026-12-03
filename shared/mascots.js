// Drawn stand-ins for the sticker images, used if a hosted image fails to load.
// Loaded in <head> so it's ready before any image can error.
function fallback(img, svg) {
  const el = document.createElement("div");
  el.className = (img.className + " fallback").trim(); el.id = img.id;
  el.innerHTML = svg;
  img.replaceWith(el);
}
window.bippyFallback = img => fallback(img, `<svg viewBox="0 0 100 105" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%">
    <path d="M16,56 C13,35 22,11 50,10 C78,11 87,35 84,56 C81,77 68,94 50,93 C32,94 19,77 16,56Z" fill="#8B5CF6"/>
    <circle cx="18" cy="22" r="11" fill="#906BCF"/><circle cx="82" cy="22" r="11" fill="#906BCF"/>
    <circle cx="35" cy="51" r="13" fill="white"/><circle cx="65" cy="51" r="13" fill="white"/>
    <circle cx="37" cy="51" r="7.5" fill="#180028"/><circle cx="67" cy="51" r="7.5" fill="#180028"/>
    <path d="M37,66 Q50,79 63,66" stroke="#180028" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`);
window.nailongFallback = img => fallback(img, `<svg viewBox="0 0 100 135" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%">
    <path d="M50,132 C28,122 22,104 40,90 C58,76 70,60 50,44" stroke="#60A5FA" stroke-width="27" stroke-linecap="round" fill="none"/>
    <circle cx="50" cy="28" r="25" fill="#60A5FA"/>
    <circle cx="37" cy="25" r="11" fill="white"/><circle cx="63" cy="25" r="11" fill="white"/>
    <circle cx="39" cy="25" r="6.5" fill="#180028"/><circle cx="65" cy="25" r="6.5" fill="#180028"/>
    <path d="M37,37 Q50,47 63,37" stroke="#1E40AF" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  </svg>`);
