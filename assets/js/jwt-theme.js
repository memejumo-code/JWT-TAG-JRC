/* Shared theme registry. Every module reads and writes the same jwt_theme key. */
(()=>{
 const themes=[["emerald","Emerald Sanctuary","#071a13"],["blue","Ocean Glass","#071626"],["violet","Violet Dusk","#181026"],["sunset","Sunset Amber","#241212"],["rose","Rose Quartz","#24141c"],["mono","Monochrome","#0f0f0f"],["golden-hour","Golden Hour","#22180e"],["forest-mist","Forest Mist","#182820"],["dark","Midnight","#0c1013"],["light","Light Linen","#faf7ef"]];
 const saved=()=>{try{return localStorage.getItem("jwt_theme")}catch{return null}};
 function apply(id,save){
  const theme=themes.find(t=>t[0]===id)||themes[0];
  document.body.classList.remove(...themes.map(t=>"theme-"+t[0]));
  document.body.classList.add("theme-"+theme[0]);
  const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=theme[2];
  document.querySelectorAll("select.theme-pick,#studioTheme").forEach(s=>s.value=theme[0]);
  if(save)try{localStorage.setItem("jwt_theme",theme[0])}catch{}
 }
 document.querySelectorAll("select.theme-pick").forEach(select=>{
  select.innerHTML=themes.map(t=>`<option value="${t[0]}">${t[1]}</option>`).join("");
  select.addEventListener("change",()=>apply(select.value,true));
 });
 apply(saved(),false);
 addEventListener("storage",e=>{if(e.key==="jwt_theme")apply(e.newValue,false)});
})();
