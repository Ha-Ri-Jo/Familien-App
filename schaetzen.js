/* Grobe Nährwertschätzung aus Freitext, z. B. „1 Döner, 0,5 l Cola“. Allgemeine Richtwerte, keine persönlichen Daten.
   Werte je 100 g bzw. 100 ml: [kcal, Eiweiß, Fett, Kohlenhydrate]. Übliche Portionen sind Annahmen. */
(function(){
/* Unterwegs und Getränke: Bosch BKK Nährwert-ABC und SBK-Nährwerttabelle; Döner und Pfannkuchen: Yazio; Currywurst, Schorle, Radler und Kaffee mit Milch daraus zusammengerechnet */
const MEHR={"Döner":[174,10.5,4.9,20.8],"Pizza":[232,10,8,28],"Pommes frittiert":[295,4,15,37],"Leberkäse":[294,12,27,0.5],"Maultaschen":[218,8,8,27],"Brezel":[226,7.2,1.8,45],"Hamburger":[239,12,9,28],"Cheeseburger":[250,13.3,10.8,25],
"Bier":[43,0.5,0,3.1],"Weizenbier":[46,0.5,0,3],"Radler":[43,0.2,0,7],"Wein":[70,0.1,0,2.6],"Cola":[43,0,0,10.9],"Apfelsaft":[57,0.1,0,11.7],"Apfelschorle":[28,0,0,5.9],"Kaffee":[2,0.1,0,0.3],"Kaffee mit Milch":[12,0.9,0.4,1.2],"Cappuccino":[47,3.4,1.5,4.9],"Wasser":[0,0,0,0],
"Kuchen":[203,2.7,7.5,31.2],"Eis":[253,3,14,28],"Schokolade":[531,9.2,30,56],"Berliner":[317,8.7,11.8,44],"Kekse":[422,8,10,75],"Currywurst":[237,9,18.3,8.3],
"Pfannkuchen":[221,11,6,31],"Skyr":[63,11,0.2,4],"Hüttenkäse":[98,13,4.3,2.6],"Joghurt":[60,4,3.2,4.5],"Lachs":[200,20,13.4,0],"Thunfisch":[110,25,0.8,0],"Fischstäbchen":[195,13,8.5,17],"Vollkornbrot":[215,7.5,1.3,40],"Apfel":[54,0.3,0.1,12],"Mozzarella":[250,18,19,1],"Kidneybohnen":[105,8,0.6,14]};
/* Suchwort → [Lebensmittel, übliche Portion in g, einzelnes Stück beim Zählen, „Stück“/„Kugel“] */
const W={
"döner":["Döner",360],"kebab":["Döner",360],"kebap":["Döner",360],"dürüm":["Döner",360],"pizza":["Pizza",350,0,90],"pommes":["Pommes frittiert",150],"ofenpommes":["Ofenpommes",200],"leberkäse":["Leberkäse",125],"fleischkäse":["Leberkäse",125],"maultaschen":["Maultaschen",200,50],"maultasche":["Maultaschen",50],"brezel":["Brezel",85],"breze":["Brezel",85],"hamburger":["Hamburger",110],"burger":["Hamburger",250],"cheeseburger":["Cheeseburger",120],"currywurst":["Currywurst",230],
"bier":["Bier",500],"pils":["Bier",330],"weizen":["Weizenbier",500],"weizenbier":["Weizenbier",500],"hefeweizen":["Weizenbier",500],"radler":["Radler",500],"wein":["Wein",200],"rotwein":["Wein",200],"weißwein":["Wein",200],"cola":["Cola",330],"limo":["Cola",330],"limonade":["Cola",330],"fanta":["Cola",330],"spezi":["Cola",330],"cola light":["Wasser",330],"cola zero":["Wasser",330],"apfelsaft":["Apfelsaft",200],"saft":["Apfelsaft",200],"schorle":["Apfelschorle",500],"wasser":["Wasser",300],"tee":["Wasser",250],"kaffee":["Kaffee",200],"espresso":["Kaffee",40],"kaffee mit milch":["Kaffee mit Milch",200],"cappuccino":["Cappuccino",150],"latte macchiato":["Cappuccino",250],"milchkaffee":["Cappuccino",200],
"kuchen":["Kuchen",130],"eis":["Eis",120,0,60],"schokolade":["Schokolade",25],"schoki":["Schokolade",25],"berliner":["Berliner",65],"kekse":["Kekse",40,10],"keks":["Kekse",10],
"pfannkuchen":["Pfannkuchen",180,90],"pancakes":["Pfannkuchen",105,35],"pancake":["Pfannkuchen",105,35],"panckes":["Pfannkuchen",105,35],"pankakes":["Pfannkuchen",105,35],"pancaces":["Pfannkuchen",105,35],"skyr":["Skyr",200],"hüttenkäse":["Hüttenkäse",200],"joghurt":["Joghurt",150],"griechischer joghurt":["griech. Joghurt 10 %",150],"lachs":["Lachs",150],"räucherlachs":["Räucherlachs",100],"thunfisch":["Thunfisch",150],"fischstäbchen":["Fischstäbchen",150,30],"vollkornbrot":["Vollkornbrot",60],"apfel":["Apfel",150],"äpfel":["Apfel",150],"mozzarella":["Mozzarella",125],"kidneybohnen":["Kidneybohnen",125],
"avocado":["Avocado",100],"baguette":["Baguette",150],"banane":["Banane",120],"bananen":["Banane",120],"beeren":["Beeren",100],"himbeeren":["Beeren",100],"erdbeeren":["Beeren",100],"heidelbeeren":["Beeren",100],"beilagensalat":["Beilagensalat mit Dressing",150],"bratwurst":["Bratwurst",120],"rote wurst":["Bratwurst",120],"rote":["Bratwurst",120],"brötchen":["Brötchen",60],"semmel":["Brötchen",60],"weckle":["Brötchen",60],"butter":["Butter",10],"calamari":["Calamari frittiert",200],"chips":["Chips",50],"edamame":["Edamame ohne Schote",200],"ei":["Ei",55],"eier":["Ei",55],"entrecôte":["Entrecôte gegart",250],"entrecote":["Entrecôte gegart",250],"steak":["Entrecôte gegart",250],"rindersteak":["Entrecôte gegart",250],"putensteak":["Pute gegart",140],"erdnusscreme":["Erdnusscreme",15],"erdnussbutter":["Erdnusscreme",15],"erdnusssoße":["Erdnusssoße",70],"dip":["Fertig-Dip",40],"rahmsoße":["Rahmsoße",120],"feta":["Feta",80],"schafskäse":["Feta",80],"flammkuchen":["Flammkuchen",300],"frischkäse":["Frischkäse light",30],"garnelen":["Garnelen gegart",150],"gemüse":["Gemüse",200],"käse":["Gouda",30],"gouda":["Gouda",30],"leberwurst":["grobe Leberwurst",40],"haferflocken":["Haferflocken",40],"hähnchen":["Hähnchenbrust gegart",150],"hähnchenbrust":["Hähnchenbrust gegart",150],"hähnchenschenkel":["Hähnchenschenkel mit Haut gegart",110],"kartoffeln":["Kartoffeln gekocht",250],"püree":["Kartoffelpüree (Packung)",300],"kartoffelbrei":["Kartoffelpüree (Packung)",300],"kartoffelpüree":["Kartoffelpüree (Packung)",300],"ketchup":["Ketchup",20],"kichererbsen":["Kichererbsen (Dose)",125],"knoblauchsoße":["Knoblauchsoße",50],"aioli":["Knoblauchsoße",30],"köttbullar":["Köttbullar",250,20],"magerquark":["Magerquark",250],"quark":["Magerquark",250],"mais":["Mais (Dose)",100],"mango":["Mango",150],"mayo":["Mayo",20],"mayonnaise":["Mayo",20],"milch":["Milch 1,5 %",200],"brot":["Mischbrot",60],"nudeln":["Nudeln gekocht",250],"spaghetti":["Nudeln gekocht",250],"nüsse":["Nüsse",25],"mandeln":["Nüsse",25],"parmesan":["Parmesan",15],"popcorn":["Popcornmais",30],"pute":["Pute gegart",140],"reis":["Reis gekocht",180],"röstzwiebeln":["Röstzwiebeln",15],"salat":["Salat/Tomate/Gurke",150],"tomaten":["Salat/Tomate/Gurke",100],"gurke":["Salat/Tomate/Gurke",100],"schnitzel":["Schnitzel paniert",180],"senf":["Senf",15],"spätzle":["Spätzle gekocht",250],"sucuk":["Sucuk",50],"teriyakisoße":["Teriyaki-Soße",50],"toast":["Toast",30],"wassermelone":["Wassermelone",400],"whey":["Whey-Isolat",30],"wrap":["Protein-Wrap",65],"zwiebelrahmsoße":["Zwiebelrahmsoße",120],"öl":["Öl",10],"olivenöl":["Öl",10]};
/* Zusammengesetztes und Wörter, die sonst falsch erkannt würden */
const AUS=[[/pizza[- ](salami|schinken|margherita|funghi|hawaii|tonno|prosciutto|speciale)/g,"pizza"],[/salamipizza/g,"pizza"],[/(skyr|quark)[- ]?dip/g,"100 g $1"],[/(leber|fleisch)käs(?=brötchen|semmel|weckle|wecken)/g,"$1käse"],[/(^|[^a-zäöüß])((?:\d+(?:[.,]\d+)?\s*x?\s*|zwei |drei |vier )?)(?!(?:vollkorn|mehrkorn|körner|laugen|roggen|dinkel|weizen|sesam|mohn|milch|schoko|rosinen|butter|doppel|aufback|kürbiskern|ciabatta)(?:brötchen|semmel|weckle|wecken))([a-zäöüß]{4,})(?:brötchen|semmel|weckle|wecken)(?![a-zäöüß])/g,"$1$2$3, $2brötchen"],[/butterbrezel/g,"brezel, 20 g butter"],[/käsebrot/g,"brot, butter, käse"],[/butterbrot/g,"brot, butter"],[/cola[- ](light|zero)/g,"cola $1"]];
const FALSCH=/(kartoffel|nudel|wurst|eier|fleisch|thunfisch|krabben)salat|salami|milchreis|milchshake|eiskaffee|käsekuchen|sahnetorte|burger king|käsespätzle|reisnudel|erdbeerkuchen mit/;
const BELAG=/^(salami|schinken|käse|pilze?|champignons|salat|soße|sauce|kräutersoße|knoblauchsoße|zwiebeln?|allem|alles|scharf|scharfer soße|rucola|tomaten?|fleisch|peperoni|thunfisch)$/;
const ZAHLW={halb:.5,halbe:.5,halber:.5,halbes:.5,halben:.5,"½":.5,"¼":.25,ein:1,eine:1,einen:1,einer:1,einem:1,zwei:2,drei:3,vier:4,"fünf":5,sechs:6,doppelte:2,doppelter:2};
const nrm=t=>String(t||"").toLowerCase().replace(/[„“"!?()]/g," ").replace(/\s+/g," ").trim();
const N0=()=>({kcal:0,p:0,f:0,kh:0}),K=["kcal","p","f","kh"];
const plus=(a,b,x)=>{for(const k of K)a[k]+=(Number(String(b[k]??0).replace(",","."))||0)*x};
/* Menge vorn oder hinten: 150 g, 0,5 l, 2 Scheiben, halbe … */
function menge(t){
  let g=null,n=1,stueck=false,gez=false;
  t=t.replace(/(\d+(?:[.,]\d+)?)\s*(kg|gramm|gr|g|ml|cl|liter|l|el|tl)(?![a-zäöüß])\.?/,(_,z,u)=>{const x=Number(z.replace(",","."));g=x*({kg:1000,liter:1000,l:1000,cl:10,el:12,tl:5}[u]||1);return " "}).trim();
  t=t.replace(/^(\d+(?:[.,]\d+)?)\s*(?:x|×)?\s*/,(_,z)=>{n=Number(z.replace(",","."));gez=true;return ""});
  for(let i=0;i<2;i++)t=t.replace(/^([a-zäöüß½¼]+)\s+/,(m,w)=>{if(ZAHLW[w]==null)return m;n*=ZAHLW[w];return ""});
  t=t.replace(/^(maß)\s+/,()=>{g=1000;return ""});
  t=t.replace(/^(stücke?|scheiben?|portion(?:en)?|teller|gläser|glas|tassen?|dosen?|flaschen?|kugeln?|becher|kleiner?s?|großer?s?|etwas)\s+/,(_,u)=>{if(/^(st|kug)/.test(u))stueck=true;if(/^gro/.test(u))n*=1.3;if(/^kle/.test(u))n*=.7;return ""});
  return {g:g==null?null:g*n,n,stueck,gez,rest:t.trim()}}
function wort(t){ // letztes passendes Wort gewinnt (deutsche Zusammensetzungen), bei gleichem Ende das längste
  if(FALSCH.test(t))return null;let b=null;
  for(const k of Object.keys(W)){let i=t.lastIndexOf(k);if(i<0)continue;const e=i+k.length,vor=t[i-1],nach=t[e];
    if(nach&&/[a-zäöüß]/.test(nach))continue;if(k.length<=5&&vor&&/[a-zäöüß]/.test(vor)&&!/^(käse|salat|brot|pizza|nüsse)$/.test(k))continue;
    if(!b||e>b.e||(e===b.e&&k.length>b.k.length))b={k,e}}
  return b&&b.k}
/* gerichte: [{name, werte}] mit Werten je Portion. liste: private Werte je 100 g aus der Datenbank, gehen vor. */
window.schaetzeEssen=function(text,gerichte,liste){
  const r={werte:N0(),teile:[],offen:[]},T=nrm(text);if(!T)return r;
  const G=(gerichte||[]).map(g=>({n:nrm(g.name),kurz:nrm(String(g.name).split(",")[0]),g})).filter(x=>x.n);
  const ger=t=>G.find(x=>x.n===t)||G.find(x=>x.kurz===t);
  const teil=(roh,vorher)=>{const m=menge(roh),d=m.g==null&&(ger(roh)||ger(m.rest));
    if(d){plus(r.werte,d.g.werte,m.n);r.teile.push(d.g.name+(m.n!==1?" × "+String(m.n).replace(".",","):""));return "ger"}
    if(BELAG.test(m.rest)&&/^(Döner|Pizza|Flammkuchen|Hamburger|Cheeseburger)$/.test(vorher||""))return vorher;
    const k=wort(m.rest);if(!k){if(m.rest)r.offen.push(roh);return ""}
    const [name,port,zaehl,st]=W[k],v=(liste||{})[name]||MEHR[name];if(!v){r.offen.push(roh);return ""}
    const g=m.g!=null?m.g:m.n*(m.stueck&&(st||zaehl)?(st||zaehl):m.gez&&zaehl&&m.n>=1?zaehl:port);
    plus(r.werte,{kcal:v[0],p:v[1],f:v[2],kh:v[3]},g/100);r.teile.push(`${k==="cola light"||k==="cola zero"?"Cola ohne Zucker":name} ${Math.round(g)} g`);return name};
  if(ger(T)||ger(menge(T).rest)){teil(T,"")}
  else{let t=T;for(const [a,b] of AUS)t=t.replace(a,b);t=t.replace(/kaffee mit milch/g,"kaffee~mit~milch");let v="";
    for(const x of t.split(/,(?!\d)|[+&;\n]|\s(?:und|mit|im|in|dazu|sowie|auf)\s/)){const y=x.replace(/~/g," ").replace(/^(dazu|und|mit|der|die|das|dem|einem?)\s+/,"").trim();if(y)v=teil(y,v)||v}}
  for(const k of K)r.werte[k]=Math.round(r.werte[k]);return r};
})();
