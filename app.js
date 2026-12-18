// Normaliza SQL para comparar respuestas
// En Postgres los literales distinguen mayúsculas, en SQLite no
function norm(s){
  if(!s) return '';
  var pg = (typeof DIALECTO !== 'undefined' && DIALECTO === 'postgres');
  var literales = [];
  var t = String(s).replace(/'[^']*'/g, function(m){
    literales.push(pg ? m : m.toLowerCase());
    return '\x01' + (literales.length - 1) + '\x01';
  });
  t = t
    .toLowerCase()
    .replace(/"([a-z_][a-z0-9_]*)"/g, '$1')
    .replace(/"/g, "'")
    .replace(/!=/g, '<>')
    .replace(/==/g, '=')
    .replace(/;+\s*$/, '')
    .replace(/\s+/g, ' ')
    .replace(/\bcount\(\s*1\s*\)/g, 'count(*)')
    .replace(/\s+as\s+/g, ' ')
    .replace(/\s*([(),=<>!+\-*\/%\.]+)\s*/g, '$1')
    .trim();
  return t.replace(/\x01(\d+)\x01/g, function(_, i){ return literales[+i]; });
}
// Orden real de niveles, igual que los bancos
var ORDEN_NIVELES=['intro','distinct','where','combo','paren','in','between','like','alias','math','round','fechas','orderby','agregados','groupby','having','texto','case','cast','joins','autojoin','union','subquery','cte','window','insert','update','delete','sucios','crear','index','transacciones','recursivo','dialecto','proyecto'];
// ===== DIALECTO: mismo curso, prestigio compartido =====
// Los niveles iguales ya estan acreditados en los dos dialectos.
// Los que cambian de sintaxis se repiten completos, teoria incluida.
var DIALECTO = localStorage.getItem('dialecto_sqljourney') || 'sqlite';
if(DIALECTO !== 'postgres') DIALECTO = 'sqlite';
var NIVELES_QUE_CAMBIAN = ['like','math','round','fechas','texto','case','cast','having','insert','sucios','crear','dialecto','proyecto'];
var progresoPorDialecto = {sqlite:{}, postgres:{}};
var nivelesHechosPorDialecto = {sqlite:[], postgres:[]};
try{
  var _pd = JSON.parse(localStorage.getItem('progresoDialectos_sqljourney') || 'null');
  if(_pd && _pd.sqlite) progresoPorDialecto = {sqlite:_pd.sqlite||{}, postgres:_pd.postgres||{}};
  else progresoPorDialecto.sqlite = JSON.parse(localStorage.getItem('progresoNivel_sqljourney') || '{}') || {};
}catch(e){}
try{
  var _nd = JSON.parse(localStorage.getItem('levelsDoneDialectos_sqljourney') || 'null');
  if(_nd && _nd.sqlite) nivelesHechosPorDialecto = {sqlite:_nd.sqlite||[], postgres:_nd.postgres||[]};
}catch(e){}
// Los niveles iguales se comparten entre dialectos: progreso y palomita
function sincronizarNivelesIguales(){
  ORDEN_NIVELES.forEach(function(k){
    if(NIVELES_QUE_CAMBIAN.indexOf(k) !== -1) return;
    var p = Math.max(progresoPorDialecto.sqlite[k]||0, progresoPorDialecto.postgres[k]||0);
    progresoPorDialecto.sqlite[k] = p;
    progresoPorDialecto.postgres[k] = p;
    var hecho = nivelesHechosPorDialecto.sqlite.indexOf(k) !== -1
             || nivelesHechosPorDialecto.postgres.indexOf(k) !== -1;
    if(hecho){
      if(nivelesHechosPorDialecto.sqlite.indexOf(k) === -1) nivelesHechosPorDialecto.sqlite.push(k);
      if(nivelesHechosPorDialecto.postgres.indexOf(k) === -1) nivelesHechosPorDialecto.postgres.push(k);
    }
  });
}
sincronizarNivelesIguales();
var progresoNivel = progresoPorDialecto[DIALECTO];
// Niveles acreditados en cualquier dialecto: eso manda en prestigio y examenes
function nivelesUnion(){
  var u = {};
  nivelesHechosPorDialecto.sqlite.concat(nivelesHechosPorDialecto.postgres).forEach(function(k){ u[k]=1; });
  return Object.keys(u).filter(function(k){ return ORDEN_NIVELES.indexOf(k) !== -1; });
}
function guardarDialectos(){
  sincronizarNivelesIguales();
  try{
    localStorage.setItem('progresoDialectos_sqljourney', JSON.stringify(progresoPorDialecto));
    localStorage.setItem('levelsDoneDialectos_sqljourney', JSON.stringify(nivelesHechosPorDialecto));
    localStorage.setItem('dialecto_sqljourney', DIALECTO);
  }catch(e){}
}
function pintarToggleDialecto(){
  var bS = el('btnDialectoSqlite'), bP = el('btnDialectoPostgres');
  if(bS){ var onS = DIALECTO==='sqlite'; bS.style.background = onS?'#00e5ff':'#000'; bS.style.color = onS?'#000':'#00e5ff'; bS.setAttribute('aria-pressed', onS); }
  if(bP){ var onP = DIALECTO==='postgres'; bP.style.background = onP?'#00e5ff':'#000'; bP.style.color = onP?'#000':'#00e5ff'; bP.setAttribute('aria-pressed', onP); }
  var m = el('mlMotor'); if(m) m.textContent = DIALECTO==='postgres' ? 'PGlite (Postgres)' : 'sql.js (SQLite)';
}
// Cambia el cajon activo sin tocar prestigio, XP ni racha
function activarDialecto(d, repintar){
  DIALECTO = (d === 'postgres') ? 'postgres' : 'sqlite';
  progresoNivel = progresoPorDialecto[DIALECTO];
  nivelesHechos = nivelesHechosPorDialecto[DIALECTO];
  nivelesCompletados = nivelesUnion().length;
  guardarDialectos();
  pintarToggleDialecto();
  if(typeof actualizarDesplegable === 'function') actualizarDesplegable();
  if(repintar && typeof siguiente === 'function') siguiente();
}
var idActualGlobal=parseInt(lsGet('ejercicio_sqljourney'))||0;
let temaActual=localStorage.getItem('tema_sqljourney')||'base';
let temasComprados=['base'];
try{ temasComprados=JSON.parse(localStorage.getItem('temas_sqljourney')||'["base"]')||['base']; }catch(e){ temasComprados=['base']; }
let temaPendiente=null;
let nivelActual=localStorage.getItem('nivel_sqljourney')||'intro';
// Migra niveles viejos que ya no existen
if(nivelActual==='limit') nivelActual='orderby';
if(nivelActual==='nulos') nivelActual='cast';
if(nivelActual==='crud') nivelActual='insert';
if(ORDEN_NIVELES.indexOf(nivelActual)===-1 && nivelActual!=='maestro') nivelActual='intro';
let nivel=nivelActual;
const PRECIOS_TEMA = { base:0, matrix:200, gameboy:300, fontanero:400, erizo:500, castillo:600, comepuntos:700, invasor:800, burbuja:900, bloques:1000, leyenda:1100, cazador:1200 };
// Aplica tema guardado al body
function aplicarTema(){document.body.setAttribute('data-tema', temaActual);let sel = document.getElementById('selectorTema');
  if(sel) sel.value = temaActual;}
// Cambia tema si ya lo compró
function cambiarTema(nuevo){if(!temasComprados.includes(nuevo)){temaPendiente = nuevo;alert('🔒 Ese tema cuesta ' + PRECIOS_TEMA[nuevo] + ' XP. Dale al botón 🛒 para comprarlo.');return;}temaPendiente = null;temaActual = nuevo;localStorage.setItem('tema_sqljourney', temaActual);aplicarTema();}
// Compra tema con XP
function comprarTema(){
  let sel = temaPendiente || document.getElementById('selectorTema').value;
  if(temasComprados.includes(sel)) return alert('✅ Ya tienes ese tema, solo selecciónalo.');
  let precio = PRECIOS_TEMA[sel];
  if(xp < precio) return alert('😢 Te faltan XP. Tienes ' + xp + ' y cuesta ' + precio);
  xp -= precio;
  temasComprados.push(sel);
  localStorage.setItem('temas_sqljourney', JSON.stringify(temasComprados));
  temaActual = sel;
  temaPendiente = null;
  localStorage.setItem('tema_sqljourney', temaActual);
  aplicarTema();
  guardar();
  alert('🎉 Tema ' + sel + ' desbloqueado y aplicado!');
}
// ===== REDENCIÓN =====
var redencion = {activa:false, usada:false, antes:0, pregunta:null};
// Muestra pregunta de redencion
function mostrarRedencion(r){
  if(redencion.usada){ racha = 0; redencion.usada = false; guardar(); return; }
  redencion.antes = r;
  redencion.activa = true;
  var todos = (typeof ORDEN_NIVELES !== 'undefined' ? ORDEN_NIVELES : ['intro','distinct','where','combo','paren','in','between','like','alias','math','round','fechas']);
  var idxActual = todos.indexOf(nivelActual);
  if(idxActual === -1) idxActual = 0;
  // Solo niveles acreditados en este dialecto, mas el actual
  var permitidos = todos.slice(0, idxActual + 1).filter(function(n){
    return n === nivelActual || nivelesHechos.indexOf(n) !== -1;
  });
  if(!permitidos.length) permitidos = [nivelActual];
  var nivelR = permitidos[Math.floor(Math.random() * permitidos.length)];
  var arrCompleto = PASOS_POR_NIVEL[nivelR] || PASOS_POR_NIVEL['intro'];
  // Solo tipeo, nunca teoria
  var arr = arrCompleto.filter(function(p){
    return String(campoDialecto(p.q)).indexOf('TEORÍA') === -1;
  });
  if(arr.length === 0) arr = arrCompleto;
  var paso = arr[Math.floor(Math.random() * arr.length)];
  redencion.pregunta = { q: campoDialecto(paso.q), r: campoDialecto(paso.r) };
  el('redencionPregunta').innerHTML = 'Perdiste tu racha de ' + r + ' - [' + nivelR.toUpperCase() + '] Contesta para quedarte en ' + Math.floor(r/2) + ': ' + redencion.pregunta.q;
  el('redencionInput').value = '';
  el('redencionBox').style.display = 'block';
  el('redencionInput').focus();
  el('redencionInput').onkeydown = function(e){
    if(e.key === 'Enter'){ e.preventDefault(); responderRedencion(); }
  };
}
// Revisa respuesta de redencion
function responderRedencion(){
  var ok = normJoin(el('redencionInput').value) === normJoin(redencion.pregunta.r);
  el('redencionBox').style.display = 'none';
  redencion.activa = false;
  redencion.usada = true;
  if(ok){
    racha = Math.floor(redencion.antes / 2);
    respondido = true;
    el('msg').innerHTML = '<span class="good">🔥 REDENCIÓN LOGRADA - Te quedas en ' + racha + ' de ' + redencion.antes + '</span>'
      + '<br><button class="btn" onclick="intentarSiguiente()" style="background:#00ff9d;color:#000;margin-top:8px">▶ SIGUIENTE</button>';
    alert('🔥 REDENCIÓN LOGRADA! Te quedas en ' + racha + ' de ' + redencion.antes);
  } else {
    racha = 0;
    redencion.usada = false;
    alert('💀 REDENCIÓN FALLIDA. Racha a 0.');
  }
  guardar();
  actualizarBurbujaRacha();
}
// Rendirse en la redencion
function cerrarRedencion(){
  el('redencionBox').style.display = 'none';
  redencion.activa = false;
  redencion.usada = false;
  racha = 0;
  guardar();
  actualizarBurbujaRacha();
}
// Fin Redencion

// Busca elemento por id
function el(i){ return document.getElementById(i); }
// Lee localStorage con respaldo
function lsGet(k,d){ try{ var v = localStorage.getItem(k); return v === null ? d : v; }catch(e){ return d; } }
// Guarda en localStorage seguro
function lsSet(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
// Pinta la racha en la burbuja
function actualizarBurbujaRacha(){
  var b = el('burbujaRacha');
  if(!b) return;
  var r = (typeof racha !== 'undefined') ? racha : 0;
  b.textContent = '🔥 ' + r;
}
var xp = +lsGet('xp_sqljourney','0') || 0, racha = +lsGet('racha_sqljourney','0') || 0;
var nivelesCompletados = +lsGet('nivelesCompletados_sqljourney','0') || 0, examenesPasados = +lsGet('examenesPasados_sqljourney','0') || 0;
// Limpia niveles por dialecto
['sqlite','postgres'].forEach(function(d){
  if(!Array.isArray(nivelesHechosPorDialecto[d])) nivelesHechosPorDialecto[d] = [];
  nivelesHechosPorDialecto[d] = nivelesHechosPorDialecto[d].filter(function(k, i, arr){
    return ORDEN_NIVELES.indexOf(k) !== -1 && arr.indexOf(k) === i;
  });
});
// Niveles acreditados del dialecto activo
var nivelesHechos = nivelesHechosPorDialecto[DIALECTO];
// Migracion: si todavia no hay cajones por dialecto, lo guardado era de SQLite
if(!nivelesHechosPorDialecto.sqlite.length && !nivelesHechosPorDialecto.postgres.length){
  try{ nivelesHechosPorDialecto.sqlite = JSON.parse(lsGet('levelsDone_sqljourney','[]')) || []; }catch(e){ nivelesHechosPorDialecto.sqlite = []; }
  nivelesHechosPorDialecto.sqlite = nivelesHechosPorDialecto.sqlite.filter(function(k, i, arr){
    return ORDEN_NIVELES.indexOf(k) !== -1 && arr.indexOf(k) === i;
  });
}
sincronizarNivelesIguales();
nivelesHechos = nivelesHechosPorDialecto[DIALECTO];
// Prestigio y examenes cuentan niveles de cualquier dialecto, no se reinician
nivelesCompletados = nivelesUnion().length;
guardarDialectos();
lsSet('levelsDone_sqljourney', JSON.stringify(nivelesHechosPorDialecto.sqlite));
lsSet('nivelesCompletados_sqljourney', nivelesCompletados);
var misionesHechas = []; try{ misionesHechas = JSON.parse(lsGet('misionesDone_sqljourney','[]')) || [] }catch(e){ misionesHechas = [] }
var misionesHechasIA = []; try{ misionesHechasIA = JSON.parse(lsGet('misionesIA_sqljourney','[]')) || [] }catch(e){ misionesHechasIA = [] }
var PRESTIGIOS = ['SIN PRESTIGIO','1 - HELLO WORLD','2 - PRIMER COMMIT','3 - SELECT SUPREMO','4 - WHERE LEGENDARIO','5 - INDEX INDESTRUCTIBLE','6 - PRIMARY KEY','7 - FOREIGN KEY MASTER','8 - INNER JOIN ELITE','9 - DBA','10 - ROOT ACCESS ETERNO','11 - KERNEL OVERLORD','12 - ORACULO DE LA BASE','13 - DIOS DEL SQL'];
var NOMBRES = {intro:'Nivel 1: Introduccion (50)',distinct:'Nivel 2: DISTINCT (50)',where:'Nivel 3: WHERE (50)',combo:'Nivel 4: AND OR NOT (50)',paren:'Nivel 5: Parentesis (50)',in:'Nivel 6: IN / NOT IN (50)',between:'Nivel 7: BETWEEN / NOT BETWEEN (50)',like:'Nivel 8: LIKE / NOT LIKE (50)',alias:'Nivel 9: AS - Alias (50)',math:'Nivel 10: Operadores (50)',round:'Nivel 11: ROUND (50)',fechas:'Nivel 12: Fechas (50)',orderby:'Nivel 13: ORDER BY + LIMIT (50)',agregados:'Nivel 14: COUNT SUM AVG (50)',groupby:'Nivel 15: GROUP BY (50)',having:'Nivel 16: HAVING (50)',texto:'Nivel 17: Texto (50)',case:'Nivel 18: CASE (50)',cast:'Nivel 19: NULL y CAST (50)',joins:'Nivel 20: JOINs (50)',autojoin:'Nivel 21: AUTOJOIN (50)',union:'Nivel 22: UNION (50)',subquery:'Nivel 23: Subqueries + EXISTS (50)',cte:'Nivel 24: WITH CTE (50)',window:'Nivel 25: Window ROW_NUMBER (50)',insert:'Nivel 26: INSERT (50)',update:'Nivel 27: UPDATE (50)',delete:'Nivel 28: DELETE (50)',sucios:'Nivel 29: Datos Sucios (50)',crear:'Nivel 30: CREATE TABLE (50)',index:'Nivel 31: INDEX + EXPLAIN (50)',transacciones:'Nivel 32: Transacciones (50)',recursivo:'Nivel 33: CTE Recursivo (50)',dialecto:'Nivel 34: Dialectos (50)',proyecto:'Nivel 35: PROYECTO FINAL (50)',maestro:'🤖 MODO IA'};
var NIV_TIT = {intro:'NIVEL 1 - INTRODUCCION',distinct:'NIVEL 2 - DISTINCT',where:'NIVEL 3 - WHERE',combo:'NIVEL 4 - AND OR NOT',paren:'NIVEL 5 - PARENTESIS',in:'NIVEL 6 - IN / NOT IN',between:'NIVEL 7 - BETWEEN / NOT BETWEEN',like:'NIVEL 8 - LIKE / NOT LIKE',alias:'NIVEL 9 - AS ALIAS',math:'NIVEL 10 - OPERADORES',round:'NIVEL 11 - ROUND',fechas:'NIVEL 12 - FECHAS',orderby:'NIVEL 13 - ORDER BY + LIMIT',agregados:'NIVEL 14 - COUNT SUM AVG',groupby:'NIVEL 15 - GROUP BY',having:'NIVEL 16 - HAVING',texto:'NIVEL 17 - TEXTO',case:'NIVEL 18 - CASE',cast:'NIVEL 19 - NULL Y CAST',joins:'NIVEL 20 - JOINS',autojoin:'Nivel 21 - AUTOJOIN',union:'NIVEL 22 - UNION',subquery:'NIVEL 23 - SUBQUERIES + EXISTS',cte:'NIVEL 24 - WITH CTE',window:'NIVEL 25 - WINDOW ROW_NUMBER',insert:'NIVEL 26 - INSERT',update:'NIVEL 27 - UPDATE',delete:'NIVEL 28 - DELETE',sucios:'NIVEL 29 - DATOS SUCIOS',crear:'NIVEL 30 - CREATE TABLE',index:'NIVEL 31 - INDEX + EXPLAIN',transacciones:'NIVEL 32 - TRANSACCIONES',recursivo:'NIVEL 33 - CTE RECURSIVO',dialecto:'NIVEL 34 - DIALECTOS',proyecto:'NIVEL 35 - PROYECTO FINAL'};
var stats = {comandosCompletos:0,examenesPrestigio:0,examenesPerfectos:0,maestroHechos:0,mejorRacha:0,combo5:0,combo10:0,combo15:0,combo20:0,combo25:0,combo30:0,mejorWPM:0,diariaHechas:0,prestigioLogros:{}};
try{ var _statsGuardadas = JSON.parse(lsGet('stats_sqljourney','{}')); if(_statsGuardadas) stats = Object.assign(stats, _statsGuardadas); }catch(e){}
var tiempoInicio = null, wpmActual = 0;
// Arranca cronometro de tecleo
function empezarWPM(){ if(!tiempoInicio) tiempoInicio = Date.now(); }
// Calcula palabras por minuto
function calcularWPM(texto){ if(!tiempoInicio) return 0; var min = (Date.now()-tiempoInicio)/60000; if(min <= 0) return 0; return Math.round((texto.length/5)/min); }
// ===== PRESTIGIO 13 - logros unicos =====
var PRESTIGIO_LOGROS = ['prest5','prest10','prest15','prest20','prest25','prest30','prest35','perfecto','racha30','diarias7','misiones10','misionesFinales','maestro'];
// Devuelve prestigio actual segun logros
function prestigioActual(){
  var h = stats.prestigioLogros || {}, n = 0;
  PRESTIGIO_LOGROS.forEach(function(k){ if(h[k]) n++; });
  return n;
}
// Revisa los 13 logros y avisa si subiste
function revisarPrestigios(){
  if(!stats.prestigioLogros) stats.prestigioLogros = {};
  var h = stats.prestigioLogros, antes = prestigioActual();
  if((stats.examenesPrestigio || 0) >= 1) h.prest5 = true;
  if((stats.examenesPrestigio || 0) >= 2) h.prest10 = true;
  if((stats.examenesPrestigio || 0) >= 3) h.prest15 = true;
  if((stats.examenesPrestigio || 0) >= 4) h.prest20 = true;
  if((stats.examenesPrestigio || 0) >= 5) h.prest25 = true;
  if((stats.examenesPrestigio || 0) >= 6) h.prest30 = true;
  if((stats.examenesPrestigio || 0) >= 7) h.prest35 = true;
  if((stats.examenesPerfectos || 0) >= 1) h.perfecto = true;
  if((stats.mejorRacha || 0) >= 30) h.racha30 = true;
  if((stats.diariaHechas || 0) >= 7) h.diarias7 = true;
  if(misionesHechas.length >= 10) h.misiones10 = true;
  if(['J1','J2','J3','L1','L2','L3'].every(function(id){ return misionesHechas.includes(id); })) h.misionesFinales = true;
  if((stats.maestroHechos || 0) >= 100) h.maestro = true;
  var ahora = prestigioActual();
  if(ahora > antes) alert('🏆 ¡SUBISTE DE PRESTIGIO! ' + PRESTIGIOS[ahora] + ' (' + ahora + '/13)');
}
// Pinta estadísticas en modal
function actualizarStatsUI(){
  // Pone texto si existe elemento
  var set = function(id, val){ var n = el(id); if(n) n.textContent = val; };
  set('s-comandos', stats.comandosCompletos || 0);
  set('s-examenes', examenesPasados || 0);
  set('s-perfectos', stats.examenesPerfectos || 0);
  set('s-prestigioEx', stats.examenesPrestigio || 0);
  set('s-misiones', (misionesHechas.length || 0) + '/' + (typeof MISIONES !== 'undefined' ? MISIONES.length : 16));
  set('s-diaria', stats.diariaHechas || 0);
  set('s-prestigio', prestigioActual() + '/13 - ' + PRESTIGIOS[prestigioActual()]);
  set('s-mejorRacha', stats.mejorRacha || 0);
  set('s-wpm', stats.mejorWPM || 0);
  set('s-c5', stats.combo5 || 0);
  set('s-c10', stats.combo10 || 0);
  set('s-c15', stats.combo15 || 0);
  set('s-c20', stats.combo20 || 0);
  set('s-c25', stats.combo25 || 0);
  set('s-c30', stats.combo30 || 0);
}
function abrirStats(){var todos = document.querySelectorAll('#statsModal');for(var i = 1; i < todos.length; i++) todos[i].remove(); m = el('statsModal');if(!m){m = document.createElement('div');m.id = 'statsModal';m.className = 'modalStats';
    m.innerHTML = '<div class="modalBox"><b>📊 TUS ESTADÍSTICAS</b><br><br>'
      + '⭐ Comandos: <span id="s-comandos">0</span><br>'
      + '📝 Exámenes: <span id="s-examenes">0</span><br>'
      + '🏆 Exámenes perfectos: <span id="s-perfectos">0</span><br>'
      + '👑 Exámenes prestigio: <span id="s-prestigioEx">0</span><br>'
      + '🎯 Misiones: <span id="s-misiones">0/16</span><br>'
      + '📅 Diaria: <span id="s-diaria">0</span><br>'
      + '💎 Prestigio: <span id="s-prestigio">0</span><br>'
      + '🔥 Mejor racha: <span id="s-mejorRacha">0</span><br>'
      + '⚡ Mejor WPM: <span id="s-wpm">0</span><br>'
      + 'Racha 5: <span id="s-c5">0</span><br>'
      + 'Racha 10: <span id="s-c10">0</span><br>'
      + 'Racha 15: <span id="s-c15">0</span><br>'
      + 'Racha 20: <span id="s-c20">0</span><br>'
      + 'Racha 25: <span id="s-c25">0</span><br>'
      + 'Racha 30: <span id="s-c30">0</span><br><br>'
      + '<button type="button" class="btn" onclick="cerrarStats()">CERRAR</button></div>';
    m.onclick = function(e){ if(e.target === m) cerrarStats(); };document.body.appendChild(m);}actualizarStatsUI();m.style.display = 'flex';}
function cerrarStats(){  m = el('statsModal'); if(m) m.style.display = 'none'; }
// -----FireBase----
const firebaseConfig={apiKey:"AIzaSyDLoXuNOGleHk6xwMpGMAkzBIL3H6qS6oc",authDomain:"sql-journey-7b207.firebaseapp.com",projectId:"sql-journey-7b207",storageBucket:"sql-journey-7b207.firebasestorage.app",messagingSenderId:"871790996919",appId:"1:871790996919:web:97392da49ca11b9e60cc32"};
let auth=null,db=null,usuarioActual=null,cargandoNube=false;
let ejercicioActual=0;
// Arranca Firebase y sesion
// CORREGIDO: Firebase ahora carga en async, puede llegar despues que el juego.
// Si todavia no existe, reintenta cada medio segundo en vez de rendirse.
let intentosFirebase = 0;
function iniciarFirebase(){
  try{
    if(typeof firebase==='undefined' || !firebase.auth || !firebase.firestore){
      if(intentosFirebase++ < 40) setTimeout(iniciarFirebase, 500);
      return;
    }
    if(!firebase.apps || !firebase.apps.length){
      firebase.initializeApp(firebaseConfig);
    }
    auth=firebase.auth();
    db=firebase.firestore();
    auth.onAuthStateChanged(u=>{
      if(u){
        usuarioActual=u;
        el('btnLogin').textContent='✅ '+(u.displayName?u.displayName.split(' ')[0]:'YO');
        cargarDesdeNube();
      }else{
        usuarioActual=null;
        el('btnLogin').textContent='🔑 ENTRAR CON GOOGLE';
        cargarDesdeLocal();
      }
    });
  }catch(e){
    if(intentosFirebase++ < 40) setTimeout(iniciarFirebase, 500);
  }
}
// Entra o sale Google
function loginGoogle(){
  if(!auth){ iniciarFirebase(); return alert('Espera 2 seg...'); }
  if(usuarioActual){ if(confirm('¿Cerrar sesión?')) auth.signOut(); return; }
  auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(e=>alert(e.message));
}
// Guarda local y nube
function guardarEnNube(){
  nivelesCompletados = nivelesUnion().length;
  guardarDialectos();
  lsSet('xp_sqljourney',xp);
  lsSet('racha_sqljourney',racha);
  lsSet('nivelesCompletados_sqljourney',nivelesCompletados);
  lsSet('examenesPasados_sqljourney',examenesPasados);
  lsSet('levelsDone_sqljourney',JSON.stringify(nivelesHechosPorDialecto.sqlite));
  lsSet('misionesDone_sqljourney',JSON.stringify(misionesHechas));
  lsSet('nivel_sqljourney',nivelActual);
  lsSet('tema_sqljourney',temaActual);
  lsSet('temas_sqljourney',JSON.stringify(temasComprados));
  lsSet('ejercicio_sqljourney',ejercicioActual);
  lsSet('progresoNivel_sqljourney',JSON.stringify(progresoPorDialecto.sqlite));
  if(!usuarioActual||!db||cargandoNube) return;
  db.collection('progreso').doc(usuarioActual.uid).set({
    xp, racha, nivelesCompletados, examenesPasados,
    nivelesHechos: nivelesHechosPorDialecto.sqlite,
    nivelesHechosPorDialecto, progresoPorDialecto,
    dialecto: DIALECTO,
    misionesHechas, stats, nivelActual, temaActual, temasComprados,
    ejercicioActual, progresoNivel: progresoPorDialecto.sqlite,
    actualizado: new Date()
  },{merge:true}).catch(()=>{});
}
// Recarga cajones desde local
function cargarDesdeLocal(){
  var e=lsGet('ejercicio_sqljourney');
  if(e!==null&&e!==undefined) ejercicioActual=parseInt(e)||0;
  try{
    var pd=JSON.parse(lsGet('progresoDialectos_sqljourney')||'null');
    if(pd&&pd.sqlite) progresoPorDialecto={sqlite:pd.sqlite||{},postgres:pd.postgres||{}};
    else progresoPorDialecto.sqlite=JSON.parse(lsGet('progresoNivel_sqljourney')||'{}')||{};
    var nd=JSON.parse(lsGet('levelsDoneDialectos_sqljourney')||'null');
    if(nd&&nd.sqlite) nivelesHechosPorDialecto={sqlite:nd.sqlite||[],postgres:nd.postgres||[]};
  }catch(err){}
  activarDialecto(DIALECTO,false);
}
// Baja progreso de nube
function cargarDesdeNube(){
  if(!usuarioActual||!db) return;
  cargandoNube=true;
  db.collection('progreso').doc(usuarioActual.uid).get().then(doc=>{
    if(doc.exists){
      var d=doc.data();
      xp=d.xp||0;
      racha=d.racha||0;
      examenesPasados=d.examenesPasados||0;
      misionesHechas=d.misionesHechas||[];
      if(d.stats) stats=Object.assign(stats,d.stats);
      if(d.nivelActual){ nivelActual=d.nivelActual; nivel=d.nivelActual; }
      if(d.temaActual) temaActual=d.temaActual;
      if(d.temasComprados) temasComprados=d.temasComprados;
      if(d.ejercicioActual!==undefined) ejercicioActual=d.ejercicioActual;
      // Cajones por dialecto, o migracion de lo viejo a SQLite
      if(d.progresoPorDialecto) progresoPorDialecto={sqlite:d.progresoPorDialecto.sqlite||{},postgres:d.progresoPorDialecto.postgres||{}};
      else if(d.progresoNivel) progresoPorDialecto.sqlite=d.progresoNivel;
      if(d.nivelesHechosPorDialecto) nivelesHechosPorDialecto={sqlite:d.nivelesHechosPorDialecto.sqlite||[],postgres:d.nivelesHechosPorDialecto.postgres||[]};
      else if(d.nivelesHechos) nivelesHechosPorDialecto.sqlite=d.nivelesHechos;
      activarDialecto(d.dialecto||DIALECTO,false);
    }
    nivelesCompletados=nivelesUnion().length;
    guardarDialectos();
    lsSet('xp_sqljourney',xp);
    lsSet('racha_sqljourney',racha);
    lsSet('nivelesCompletados_sqljourney',nivelesCompletados);
    lsSet('examenesPasados_sqljourney',examenesPasados);
    lsSet('levelsDone_sqljourney',JSON.stringify(nivelesHechosPorDialecto.sqlite));
    lsSet('misionesDone_sqljourney',JSON.stringify(misionesHechas));
    lsSet('nivel_sqljourney',nivelActual);
    lsSet('tema_sqljourney',temaActual);
    lsSet('temas_sqljourney',JSON.stringify(temasComprados));
    lsSet('ejercicio_sqljourney',ejercicioActual);
    lsSet('progresoNivel_sqljourney',JSON.stringify(progresoPorDialecto.sqlite));
    if(el('nivel')) el('nivel').value=nivelActual;
    cargandoNube=false;
    setTimeout(function(){
      if(typeof siguiente==='function'&&!examenActivo&&!misionActiva&&!diariaActiva) siguiente();
    },200);
  }).catch(()=>{ cargandoNube=false; });
}
//-----Anti-Cheats----
document.addEventListener('copy', e => {if(e.target.closest && e.target.closest('.nocopy,#msg,#pregunta')){e.preventDefault();try{ e.clipboardData.setData('text/plain','🚫 EN SQL JOURNEY NO SE COPIA, SE TIPEA.'); }catch(err){}}});
document.addEventListener('contextmenu', e => { if(e.target.closest && e.target.closest('.nocopy')) e.preventDefault(); });
// -----Sonido-----
var audioCtx = null;
function sonidoGamer(t){
  try{
    if(!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if(audioCtx.state === 'suspended') audioCtx.resume();
    var c = audioCtx;
    function nota(freq, delay, dur, tipo, vol){
      setTimeout(() => {
        var o = c.createOscillator(), g = c.createGain();
        o.type = tipo || 'square'; o.frequency.value = freq;
        g.gain.setValueAtTime(vol || .14, c.currentTime);
        g.gain.exponentialRampToValueAtTime(.001, c.currentTime + dur);
        o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + dur);
      }, delay);
    }
    function barrido(f1, f2, delay, dur, tipo){
      setTimeout(() => {
        var o = c.createOscillator(), g = c.createGain();
        o.type = tipo || 'sawtooth'; o.frequency.setValueAtTime(f1, c.currentTime);
        o.frequency.exponentialRampToValueAtTime(f2, c.currentTime + dur);
        g.gain.setValueAtTime(.12, c.currentTime);
        g.gain.exponentialRampToValueAtTime(.001, c.currentTime + dur);
        o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + dur);
      }, delay);
    }
    if(t === 'power15'){ [523,659,784,1046,1318,1568,2093].forEach((f,i) => nota(f, i*90, .18, 'square', .13)); barrido(200, 2000, 0, .7, 'sawtooth'); nota(2637, 700, .6, 'square', .16); nota(1318, 700, .6, 'square', .12); return; }
    if(t === 'ring20'){ nota(2093, 0, .4, 'sine', .2); nota(2637, 0, .4, 'sine', .2); nota(3135, 80, .35, 'sine', .15); barrido(400, 3500, 150, .5, 'sine'); nota(1046, 650, .25, 'square', .15); nota(1568, 800, .4, 'square', .15); return; }
    if(t === 'boss25'){ [150,120,90,60].forEach((f,i) => nota(f, i*120, .3, 'sawtooth', .18)); barrido(800, 80, 0, .5, 'sawtooth'); nota(523, 500, .25, 'square', .14); nota(784, 650, .25, 'square', .14); nota(1046, 800, .6, 'square', .16); return; }
    if(t === 'fanfarria30'){ var seq = [[523,0],[523,150],[523,300],[659,450],[784,600],[1046,750],[784,900],[1046,1050],[1174,1200],[1318,1350],[1568,1500],[2093,1700]]; seq.forEach(n => nota(n[0], n[1], .3, 'square', .14)); nota(2637, 1900, .8, 'square', .16); return; }
    var S = { wah:[[392,0,.35],[370,350,.35],[349,700,.35],[311,1050,.6]], mario:[[659,0,.25],[784,120,.25],[1318,240,.25],[1046,360,.25],[1174,480,.25],[1568,700,.5]], racha5:[[392,0,.08],[523,80,.08],[659,160,.08],[784,240,.08],[1046,320,.15]], racha10:[[1046,0,.09],[1318,90,.09],[1568,180,.09],[2093,270,.09],[2637,540,.09],[3135,810,.2]] };
    if(S[t]){ S[t].forEach(n => nota(n[0], n[1], n[2], 'square', .14)); return; }
    var o = c.createOscillator(), g = c.createGain();
    o.connect(g); g.connect(c.destination);
    var tt = c.currentTime;
    if(t === 'bien'){ o.frequency.setValueAtTime(523, tt); o.frequency.setValueAtTime(784, tt + .08); }
    else if(t === 'mal'){ o.frequency.setValueAtTime(200, tt); o.frequency.setValueAtTime(120, tt + .12); }
    else { o.frequency.setValueAtTime(523, tt); o.frequency.setValueAtTime(659, tt + .1); o.frequency.setValueAtTime(784, tt + .2); }
    o.type = 'square'; g.gain.setValueAtTime(.12, tt); g.gain.exponentialRampToValueAtTime(.001, tt + .35); o.start(tt); o.stop(tt + .35);
  }catch(e){}
}
// Guarda acreditaciones por dialecto
function guardarNivelesHechos(){
  guardarDialectos();
  lsSet('levelsDone_sqljourney', JSON.stringify(nivelesHechosPorDialecto.sqlite));
}
// Acredita nivel en dialecto activo
function marcarNivelHecho(n){
  if(n == 'maestro') return;
  if(!nivelesHechos.includes(n)){ nivelesHechos.push(n); guardarNivelesHechos(); }
  nivelesCompletados = nivelesUnion().length;
  actualizarDesplegable();
}
// Pinta palomitas segun dialecto
function actualizarDesplegable(){
  var s = el('nivel'); if(!s) return;
  for(var i = 0; i < s.options.length; i++){
    var o = s.options[i];
    if(o.value === 'maestro'){ o.text = NOMBRES.maestro; continue; }
    o.text = (nivelesHechos.includes(o.value) ? '✅ ' : '') + (NOMBRES[o.value] || o.text);
  }
}
// Pinta prestigio en pantalla
function mostrarPrestigio(){var e = el('prestigioBox'); if(!e) return;var p = prestigioActual();e.innerHTML = p >= 13 ? '🏆 PRESTIGIO MAXIMO 13/13 - DIOS DEL SQL' : p == 0 ? '⭐ SIN PRESTIGIO - Llevas ' + nivelesCompletados + ' niveles - Examenes: ' + examenesPasados : '🏆 PRESTIGIO ' + PRESTIGIOS[p] + ' (' + p + '/13) - Niveles: ' + nivelesCompletados;}
// Pinta estado del examen
function mostrarExamenBox(){
  var eb = el('examenBox'); if(!eb) return;
  eb.style.display = 'block';
  var normales = examenesPasados - (stats.examenesPrestigio || 0);
  var deberNormal = Math.floor(nivelesCompletados / 3);
  var deberPrest = Math.floor(nivelesCompletados / 5);
  var faltaPrest = nivelesCompletados >= 5 && (stats.examenesPrestigio || 0) < deberPrest;
  var faltaNormal = nivelesCompletados >= 3 && normales < deberNormal;
  if(faltaPrest){
    eb.innerHTML = '🔥 EXAMEN DE PRESTIGIO DESBLOQUEADO - PROYECTO DINAMICO 15 pasos, necesitas 11/15';
  } else if(faltaNormal){
    eb.innerHTML = '📝 EXAMEN DESBLOQUEADO - 10 preguntas, necesitas 7/10';
  } else if(nivelesCompletados < 3){
    eb.innerHTML = '📝 Llevas ' + nivelesCompletados + ' niveles - Completa 3 para tu primer EXAMEN. Examenes: ' + examenesPasados;
  } else {
    var sigNormal = (normales + 1) * 3;
    var sigPrest = ((stats.examenesPrestigio || 0) + 1) * 5;
    eb.innerHTML = '✅ EXAMEN COMPLETADO - Ya pasaste este bloque.<br>📝 Siguiente examen: nivel ' + sigNormal + ' - 🔥 Siguiente prestigio: nivel ' + sigPrest;
  }
}
// Devuelve rango segun racha
function rangoR(r){
  return r>=30 ? '👑 GOD MODE - 30'
       : r>=20 ? '☠️ KERNEL PANIC - 20'
       : r>=15 ? '🔥 ROOT ACCESS - 15'
       : r>=10 ? '🚀 DEPLOY EXITOSO - 10'
       : r>=8  ? '😈 MERGE SIN CONFLICTOS - 8'
       : r>=5  ? '🔥 OVERKILL - 5'
       : r>=4  ? '🎯 TRIPLE QUERY - 4'
       : r>=3  ? '✌️ DOUBLE SELECT - 3'
       : r>=2  ? '👊 PRIMERA SANGRE - 2'
       : '>> PLAYER 1 - EMPIEZA_';
}
// Guarda progreso y pinta
function guardar(){
  if(typeof idActual !== 'undefined' && idActual >= 0){ ejercicioActual = idActual; idActualGlobal = idActual; }
  else if(typeof idActualGlobal !== 'undefined'){ ejercicioActual = idActualGlobal; }
  revisarPrestigios();
  nivelesCompletados = nivelesUnion().length;
  guardarDialectos();
  lsSet('stats_sqljourney', JSON.stringify(stats));
  lsSet('xp_sqljourney', xp);
  lsSet('racha_sqljourney', racha);
  lsSet('nivelesCompletados_sqljourney', nivelesCompletados);
  lsSet('examenesPasados_sqljourney', examenesPasados);
  lsSet('misionesDone_sqljourney', JSON.stringify(misionesHechas));
  lsSet('misionesIA_sqljourney', JSON.stringify(misionesHechasIA));
  lsSet('nivel_sqljourney', nivelActual);
  lsSet('tema_sqljourney', temaActual);
  lsSet('temas_sqljourney', JSON.stringify(temasComprados));
  lsSet('ejercicio_sqljourney', ejercicioActual);
  if(el('xp')) el('xp').textContent = xp;
  if(el('streak')) el('streak').textContent = racha;
  if(el('rango')) el('rango').textContent = rangoR(racha);
  if(el('numRacha')) el('numRacha').textContent = racha;
  if(el('wpm')) el('wpm').textContent = wpmActual;
  mostrarPrestigio();
  mostrarExamenBox();
  if(typeof mostrarMisionBox === 'function') mostrarMisionBox();
  if(typeof mostrarDiariaBox === 'function') mostrarDiariaBox();
  actualizarDesplegable();
  guardarEnNube();
}
// Revuelve practica, teoria fija
function mez(a){
  if(!a || a.length <= 10) return a;
  var teoria = a.slice(0, 10);
  var resto = a.slice(10);
  function revolver(x){
    x = x.slice();
    for(var i = x.length - 1; i > 0; i--){
      var j = Math.floor(Math.random() * (i + 1));
      var t = x[i]; x[i] = x[j]; x[j] = t;
    }
    return x;
  }
  var boss = resto.filter(function(e){ return e.q && e.q.indexOf('BOSS') === 0; });
  var sinBoss = resto.filter(function(e){ return !(e.q && e.q.indexOf('BOSS') === 0); });
  var n1 = revolver(sinBoss.filter(function(e){ return (e.n || 1) === 1; }));
  var n2 = revolver(sinBoss.filter(function(e){ return e.n === 2; }));
  var n3 = revolver(sinBoss.filter(function(e){ return e.n >= 3; }));
  var practica = n1.concat(n2).concat(n3);
  if(boss.length){
    var pos = Math.floor(Math.random() * Math.min(10, practica.length + 1));
    practica.splice(pos, 0, boss[0]);
    for(var k = 1; k < boss.length; k++) practica.push(boss[k]);
  }
  return teoria.concat(practica);
}
// Muestra pista si aplica
function mostrarPista(){if(examenActivo||misionActiva||diariaActiva){el('msg').innerHTML='<span class="bad">🚫 EN EXAMEN / MISION / DIARIA NO HAY PISTA.</span>';return;}el('ayudaBox').style.display='block';el('btnPista').textContent='💡 PISTA ACTIVADA';el('btnPista').disabled=true;}
var idActual=-1,forzado=null,respondido=false,resp='',respReal='',modo='type';
var examenActivo=false,examenPreguntas=[],examenIdx=0,examenScore=0,examenTotal=10,examenEsPrestigio=false,examenNecesario=7;
var misionActiva=false,misionIdx=-1,misionActual=null;
var diariaActiva=false,diariaPreguntas=[],diariaIdx=0,diariaScore=0,diariaTotal=7,diariaNecesario=5;
// Fecha de hoy texto
function hoyStr(){var d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
// Diaria ya hecha hoy
function diariaHechaHoy(){return lsGet('diariaFecha_sqljourney','')===hoyStr();}
function mostrarDiariaBox(){var db=el('diariaBox');if(!db)return;db.style.display='block';if(diariaHechaHoy()){db.innerHTML='✅ MISIÓN DIARIA COMPLETADA HOY - Vuelve mañana por otra. Diaria hechas: '+(stats.diariaHechas||0);}else{db.innerHTML='📅 MISIÓN DIARIA DISPONIBLE - Mini proyecto de 7 pasos con tus niveles guardados - 5/7 para pasar +50 XP';}}
// ===== PARTE 2/4 - MISIONES =====
var MISIONES=[
{id:'R1',tier:'RECLUTA',unlock:16,titulo:'RECLUTA 1 - Filtra a los pros',historia:'Un estudio indie te contrata: "Saca solo a los players pros." 20 pasos.',pasos:[
{q:'Saca todo de players donde level > 10. Tipea:',r:'SELECT * FROM players WHERE level > 10',usa:['WHERE']},
{q:'Saca todo de players donde level > 15. Tipea:',r:'SELECT * FROM players WHERE level > 15',usa:['WHERE']},
{q:'Saca todo de players donde level < 5. Tipea:',r:'SELECT * FROM players WHERE level < 5',usa:['WHERE']},
{q:'Saca todo de players donde level = 20. Tipea:',r:'SELECT * FROM players WHERE level = 20',usa:['WHERE']},
{q:'Saca nickname de players donde level > 10. Tipea:',r:'SELECT nickname FROM players WHERE level > 10',usa:['WHERE']},
{q:'Saca nickname, level donde level >= 18. Tipea:',r:'SELECT nickname, level FROM players WHERE level >= 18',usa:['WHERE']},
{q:"Saca todo donde level > 10 AND guild = 'Nova'. Tipea:",r:"SELECT * FROM players WHERE level > 10 AND guild = 'Nova'",usa:['WHERE','AND']},
{q:'Saca todo donde level > 10 OR level < 3. Tipea:',r:'SELECT * FROM players WHERE level > 10 OR level < 3',usa:['WHERE','OR']},
{q:'Saca todo donde level BETWEEN 10 AND 20. Tipea:',r:'SELECT * FROM players WHERE level BETWEEN 10 AND 20',usa:['BETWEEN']},
{q:'Saca todo donde level NOT BETWEEN 10 AND 20. Tipea:',r:'SELECT * FROM players WHERE level NOT BETWEEN 10 AND 20',usa:['BETWEEN','NOT']},
{q:"Saca todo donde nickname LIKE 'N%'. Tipea:",r:"SELECT * FROM players WHERE nickname LIKE 'N%'",usa:['LIKE']},
{q:"Saca todo donde nickname LIKE '%x%'. Tipea:",r:"SELECT * FROM players WHERE nickname LIKE '%x%'",usa:['LIKE']},
{q:"Saca todo donde nickname IN ('Nova','Rex'). Tipea:",r:"SELECT * FROM players WHERE nickname IN ('Nova', 'Rex')",usa:['IN']},
{q:'Saca todo donde level IS NOT NULL. Tipea:',r:'SELECT * FROM players WHERE level IS NOT NULL',usa:['WHERE']},
{q:'Saca todo donde level > 10 ORDER BY level DESC. Tipea:',r:'SELECT * FROM players WHERE level > 10 ORDER BY level DESC',usa:['WHERE','ORDER BY']},
{q:'Saca top 5 donde level > 10 ORDER BY level DESC LIMIT 5. Tipea:',r:'SELECT * FROM players WHERE level > 10 ORDER BY level DESC LIMIT 5',usa:['WHERE','ORDER BY','LIMIT']},
{q:'Saca DISTINCT guild donde level > 10. Tipea:',r:'SELECT DISTINCT guild FROM players WHERE level > 10',usa:['DISTINCT','WHERE']},
{q:'Cuenta players donde level > 10. Tipea:',r:'SELECT COUNT(*) FROM players WHERE level > 10',usa:['COUNT','WHERE']},
{q:'Saca guild, COUNT(*) donde level > 10 GROUP BY guild. Tipea:',r:'SELECT guild, COUNT(*) FROM players WHERE level > 10 GROUP BY guild',usa:['WHERE','GROUP BY']},
{q:'BOSS: Saca guild, COUNT(*) donde level > 10 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC. Tipea:',r:'SELECT guild, COUNT(*) FROM players WHERE level > 10 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC',usa:['WHERE','GROUP BY','HAVING','ORDER BY']}
]},
{id:'R2',tier:'RECLUTA',unlock:16,titulo:'RECLUTA 2 - Busca por alias',historia:'El gremio te pide encontrar players por alias. 20 pasos.',pasos:[
{q:"Saca todo donde nickname LIKE 'N%'. Tipea:",r:"SELECT * FROM players WHERE nickname LIKE 'N%'",usa:['LIKE']},
{q:"Saca todo donde nickname LIKE 'A%'. Tipea:",r:"SELECT * FROM players WHERE nickname LIKE 'A%'",usa:['LIKE']},
{q:"Saca todo donde nickname LIKE '%a'. Tipea:",r:"SELECT * FROM players WHERE nickname LIKE '%a'",usa:['LIKE']},
{q:"Saca todo donde nickname LIKE '%ar%'. Tipea:",r:"SELECT * FROM players WHERE nickname LIKE '%ar%'",usa:['LIKE']},
{q:"Saca nickname donde nickname LIKE 'R%'. Tipea:",r:"SELECT nickname FROM players WHERE nickname LIKE 'R%'",usa:['LIKE']},
{q:"Saca todo donde nickname NOT LIKE 'N%'. Tipea:",r:"SELECT * FROM players WHERE nickname NOT LIKE 'N%'",usa:['LIKE','NOT']},
{q:"Saca todo donde nickname LIKE '_ex'. Tipea:",r:"SELECT * FROM players WHERE nickname LIKE '_ex'",usa:['LIKE']},
{q:"Saca todo donde nickname LIKE 'N_v%'. Tipea:",r:"SELECT * FROM players WHERE nickname LIKE 'N_v%'",usa:['LIKE']},
{q:"Saca todo donde nickname LIKE 'K%' AND level > 10. Tipea:",r:"SELECT * FROM players WHERE nickname LIKE 'K%' AND level > 10",usa:['LIKE','WHERE']},
{q:"Saca todo donde nickname LIKE '%o%' OR level < 5. Tipea:",r:"SELECT * FROM players WHERE nickname LIKE '%o%' OR level < 5",usa:['LIKE','OR']},
{q:"Saca todo donde guild LIKE 'N%'. Tipea:",r:"SELECT * FROM players WHERE guild LIKE 'N%'",usa:['LIKE']},
{q:"Saca DISTINCT nickname donde nickname LIKE 'S%'. Tipea:",r:"SELECT DISTINCT nickname FROM players WHERE nickname LIKE 'S%'",usa:['DISTINCT','LIKE']},
{q:"Cuenta donde nickname LIKE 'N%'. Tipea:",r:"SELECT COUNT(*) FROM players WHERE nickname LIKE 'N%'",usa:['COUNT','LIKE']},
{q:"Saca todo donde nickname LIKE 'N%' ORDER BY nickname ASC. Tipea:",r:"SELECT * FROM players WHERE nickname LIKE 'N%' ORDER BY nickname ASC",usa:['LIKE','ORDER BY']},
{q:"Saca todo donde nickname LIKE 'N%' LIMIT 5. Tipea:",r:"SELECT * FROM players WHERE nickname LIKE 'N%' LIMIT 5",usa:['LIKE','LIMIT']},
{q:"Saca nickname AS alias donde nickname LIKE 'N%'. Tipea:",r:"SELECT nickname AS alias FROM players WHERE nickname LIKE 'N%'",usa:['AS','LIKE']},
{q:"Saca todo donde nickname LIKE 'N%' AND guild IN ('Nova','Rex'). Tipea:",r:"SELECT * FROM players WHERE nickname LIKE 'N%' AND guild IN ('Nova', 'Rex')",usa:['LIKE','IN']},
{q:"Saca todo donde nickname LIKE 'N%' AND level BETWEEN 10 AND 20. Tipea:",r:"SELECT * FROM players WHERE nickname LIKE 'N%' AND level BETWEEN 10 AND 20",usa:['LIKE','BETWEEN']},
{q:"Saca guild, COUNT(*) donde nickname LIKE 'N%' GROUP BY guild. Tipea:",r:"SELECT guild, COUNT(*) FROM players WHERE nickname LIKE 'N%' GROUP BY guild",usa:['LIKE','GROUP BY']},
{q:"BOSS: Saca guild, COUNT(*) donde nickname LIKE 'N%' GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC. Tipea:",r:"SELECT guild, COUNT(*) FROM players WHERE nickname LIKE 'N%' GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC",usa:['LIKE','GROUP BY','HAVING','ORDER BY']}
]},
{id:'R3',tier:'RECLUTA',unlock:16,titulo:'RECLUTA 3 - Rango medio',historia:'Necesitan players de nivel medio. 20 pasos.',pasos:[
{q:'Saca todo donde level BETWEEN 10 AND 20. Tipea:',r:'SELECT * FROM players WHERE level BETWEEN 10 AND 20',usa:['BETWEEN']},
{q:'Saca todo donde level BETWEEN 5 AND 15. Tipea:',r:'SELECT * FROM players WHERE level BETWEEN 5 AND 15',usa:['BETWEEN']},
{q:'Saca todo donde level BETWEEN 1 AND 10. Tipea:',r:'SELECT * FROM players WHERE level BETWEEN 1 AND 10',usa:['BETWEEN']},
{q:'Saca todo donde level NOT BETWEEN 10 AND 20. Tipea:',r:'SELECT * FROM players WHERE level NOT BETWEEN 10 AND 20',usa:['BETWEEN','NOT']},
{q:'Saca nickname donde level BETWEEN 10 AND 20. Tipea:',r:'SELECT nickname FROM players WHERE level BETWEEN 10 AND 20',usa:['BETWEEN']},
{q:'Saca todo de warriors donde power BETWEEN 50 AND 100. Tipea:',r:'SELECT * FROM warriors WHERE power BETWEEN 50 AND 100',usa:['BETWEEN']},
{q:"Saca todo donde level BETWEEN 10 AND 20 AND guild = 'Nova'. Tipea:",r:"SELECT * FROM players WHERE level BETWEEN 10 AND 20 AND guild = 'Nova'",usa:['BETWEEN','AND']},
{q:'Saca todo donde level BETWEEN 10 AND 20 OR level = 30. Tipea:',r:'SELECT * FROM players WHERE level BETWEEN 10 AND 20 OR level = 30',usa:['BETWEEN','OR']},
{q:'Saca todo donde level BETWEEN 10 AND 20 ORDER BY level ASC. Tipea:',r:'SELECT * FROM players WHERE level BETWEEN 10 AND 20 ORDER BY level ASC',usa:['BETWEEN','ORDER BY']},
{q:'Saca todo donde level BETWEEN 10 AND 20 ORDER BY level DESC LIMIT 5. Tipea:',r:'SELECT * FROM players WHERE level BETWEEN 10 AND 20 ORDER BY level DESC LIMIT 5',usa:['BETWEEN','ORDER BY','LIMIT']},
{q:'Cuenta donde level BETWEEN 10 AND 20. Tipea:',r:'SELECT COUNT(*) FROM players WHERE level BETWEEN 10 AND 20',usa:['COUNT','BETWEEN']},
{q:'Saca DISTINCT guild donde level BETWEEN 10 AND 20. Tipea:',r:'SELECT DISTINCT guild FROM players WHERE level BETWEEN 10 AND 20',usa:['DISTINCT','BETWEEN']},
{q:"Saca todo donde nickname BETWEEN 'A' AND 'M'. Tipea:",r:"SELECT * FROM players WHERE nickname BETWEEN 'A' AND 'M'",usa:['BETWEEN']},
{q:"Saca todo donde level BETWEEN 10 AND 20 AND nickname LIKE 'N%'. Tipea:",r:"SELECT * FROM players WHERE level BETWEEN 10 AND 20 AND nickname LIKE 'N%'",usa:['BETWEEN','LIKE']},
{q:"Saca todo donde level BETWEEN 10 AND 20 AND nickname IN ('Nova','Rex'). Tipea:",r:"SELECT * FROM players WHERE level BETWEEN 10 AND 20 AND nickname IN ('Nova', 'Rex')",usa:['BETWEEN','IN']},
{q:'Saca nickname AS alias donde level BETWEEN 10 AND 20. Tipea:',r:'SELECT nickname AS alias FROM players WHERE level BETWEEN 10 AND 20',usa:['AS','BETWEEN']},
{q:'Saca guild, COUNT(*) donde level BETWEEN 10 AND 20 GROUP BY guild. Tipea:',r:'SELECT guild, COUNT(*) FROM players WHERE level BETWEEN 10 AND 20 GROUP BY guild',usa:['BETWEEN','GROUP BY']},
{q:'Saca guild, AVG(level) donde level BETWEEN 10 AND 20 GROUP BY guild. Tipea:',r:'SELECT guild, AVG(level) FROM players WHERE level BETWEEN 10 AND 20 GROUP BY guild',usa:['BETWEEN','GROUP BY','AVG']},
{q:'Saca guild, COUNT(*) donde level BETWEEN 10 AND 20 GROUP BY guild HAVING COUNT(*) > 1. Tipea:',r:'SELECT guild, COUNT(*) FROM players WHERE level BETWEEN 10 AND 20 GROUP BY guild HAVING COUNT(*) > 1',usa:['BETWEEN','GROUP BY','HAVING']},
{q:'BOSS: Saca guild, COUNT(*) donde level BETWEEN 10 AND 20 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC. Tipea:',r:'SELECT guild, COUNT(*) FROM players WHERE level BETWEEN 10 AND 20 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC',usa:['BETWEEN','GROUP BY','HAVING','ORDER BY']}
]},
{id:'R4',tier:'RECLUTA',unlock:16,titulo:'RECLUTA 4 - Top por gremio',historia:'Quieren ver a Nova, Rex y Kai. 20 pasos.',pasos:[
{q:"Saca todo donde nickname IN ('Nova','Rex','Kai'). Tipea:",r:"SELECT * FROM players WHERE nickname IN ('Nova', 'Rex', 'Kai')",usa:['IN']},
{q:"Saca todo donde nickname IN ('Nova','Rex'). Tipea:",r:"SELECT * FROM players WHERE nickname IN ('Nova', 'Rex')",usa:['IN']},
{q:"Saca todo donde nickname NOT IN ('Nova','Rex'). Tipea:",r:"SELECT * FROM players WHERE nickname NOT IN ('Nova', 'Rex')",usa:['IN','NOT']},
{q:"Saca todo donde guild IN ('Nova','Rex'). Tipea:",r:"SELECT * FROM players WHERE guild IN ('Nova', 'Rex')",usa:['IN']},
{q:"Saca todo donde level IN (10,20,30). Tipea:",r:'SELECT * FROM players WHERE level IN (10, 20, 30)',usa:['IN']},
{q:"Saca nickname donde nickname IN ('Nova','Kai'). Tipea:",r:"SELECT nickname FROM players WHERE nickname IN ('Nova', 'Kai')",usa:['IN']},
{q:"Saca todo donde nickname IN ('Nova','Rex','Kai') AND level > 10. Tipea:",r:"SELECT * FROM players WHERE nickname IN ('Nova', 'Rex', 'Kai') AND level > 10",usa:['IN','WHERE']},
{q:"Saca todo donde nickname IN ('Nova','Rex') OR level < 5. Tipea:",r:"SELECT * FROM players WHERE nickname IN ('Nova', 'Rex') OR level < 5",usa:['IN','OR']},
{q:"Saca todo donde nickname IN ('Nova','Rex','Kai') ORDER BY nickname ASC. Tipea:",r:"SELECT * FROM players WHERE nickname IN ('Nova', 'Rex', 'Kai') ORDER BY nickname ASC",usa:['IN','ORDER BY']},
{q:"Saca todo donde nickname IN ('Nova','Rex','Kai') LIMIT 5. Tipea:",r:"SELECT * FROM players WHERE nickname IN ('Nova', 'Rex', 'Kai') LIMIT 5",usa:['IN','LIMIT']},
{q:"Cuenta donde nickname IN ('Nova','Rex','Kai'). Tipea:",r:"SELECT COUNT(*) FROM players WHERE nickname IN ('Nova', 'Rex', 'Kai')",usa:['COUNT','IN']},
{q:"Saca DISTINCT guild donde nickname IN ('Nova','Rex','Kai'). Tipea:",r:"SELECT DISTINCT guild FROM players WHERE nickname IN ('Nova', 'Rex', 'Kai')",usa:['DISTINCT','IN']},
{q:"Saca todo donde nickname IN ('Nova','Rex') AND nickname LIKE 'N%'. Tipea:",r:"SELECT * FROM players WHERE nickname IN ('Nova', 'Rex') AND nickname LIKE 'N%'",usa:['IN','LIKE']},
{q:"Saca todo donde nickname IN ('Nova','Rex') AND level BETWEEN 10 AND 20. Tipea:",r:"SELECT * FROM players WHERE nickname IN ('Nova', 'Rex') AND level BETWEEN 10 AND 20",usa:['IN','BETWEEN']},
{q:"Saca nickname AS alias donde nickname IN ('Nova','Rex'). Tipea:",r:"SELECT nickname AS alias FROM players WHERE nickname IN ('Nova', 'Rex')",usa:['AS','IN']},
{q:"Saca todo de warriors donde guild IN ('Nova','Rex','Kai') AND power > 50. Tipea:",r:"SELECT * FROM warriors WHERE guild IN ('Nova', 'Rex', 'Kai') AND power > 50",usa:['IN','WHERE']},
{q:"Saca guild, COUNT(*) donde nickname IN ('Nova','Rex','Kai') GROUP BY guild. Tipea:",r:"SELECT guild, COUNT(*) FROM players WHERE nickname IN ('Nova', 'Rex', 'Kai') GROUP BY guild",usa:['IN','GROUP BY']},
{q:"Saca guild, COUNT(*) donde guild IN ('Nova','Rex') GROUP BY guild HAVING COUNT(*) > 1. Tipea:",r:"SELECT guild, COUNT(*) FROM players WHERE guild IN ('Nova', 'Rex') GROUP BY guild HAVING COUNT(*) > 1",usa:['IN','GROUP BY','HAVING']},
{q:"Saca todo donde nickname IN (SELECT nickname FROM champions). Tipea:",r:'SELECT * FROM players WHERE nickname IN (SELECT nickname FROM champions)',usa:['IN','SUBQUERY']},
{q:"BOSS: Saca guild, COUNT(*) donde nickname IN ('Nova','Rex','Kai') GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC. Tipea:",r:"SELECT guild, COUNT(*) FROM players WHERE nickname IN ('Nova', 'Rex', 'Kai') GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC",usa:['IN','GROUP BY','HAVING','ORDER BY']}
]},
{id:'R5',tier:'RECLUTA',unlock:16,titulo:'RECLUTA 5 - Alias limpios',historia:'El cliente quiere ver nickname como alias. 20 pasos.',pasos:[
{q:'Saca nickname como alias de players. Tipea:',r:'SELECT nickname AS alias FROM players',usa:['AS']},
{q:'Saca level como nivel de players. Tipea:',r:'SELECT level AS nivel FROM players',usa:['AS']},
{q:'Saca nickname, level como nivel. Tipea:',r:'SELECT nickname, level AS nivel FROM players',usa:['AS']},
{q:'Saca nickname AS alias, guild AS gremio. Tipea:',r:'SELECT nickname AS alias, guild AS gremio FROM players',usa:['AS']},
{q:'Saca nickname alias sin AS. Tipea:',r:'SELECT nickname alias FROM players',usa:['AS']},
{q:'Saca COUNT(*) como total de players. Tipea:',r:'SELECT COUNT(*) AS total FROM players',usa:['AS','COUNT']},
{q:'Saca nickname como alias donde level > 10. Tipea:',r:'SELECT nickname AS alias FROM players WHERE level > 10',usa:['AS','WHERE']},
{q:"Saca nickname como alias donde nickname LIKE 'N%'. Tipea:",r:"SELECT nickname AS alias FROM players WHERE nickname LIKE 'N%'",usa:['AS','LIKE']},
{q:'Saca nickname como alias ORDER BY alias ASC. Tipea:',r:'SELECT nickname AS alias FROM players ORDER BY alias ASC',usa:['AS','ORDER BY']},
{q:'Saca nickname como alias LIMIT 5. Tipea:',r:'SELECT nickname AS alias FROM players LIMIT 5',usa:['AS','LIMIT']},
{q:'Saca guild como gremio, COUNT(*) como total GROUP BY guild. Tipea:',r:'SELECT guild AS gremio, COUNT(*) AS total FROM players GROUP BY guild',usa:['AS','GROUP BY']},
{q:'Saca AVG(level) como promedio de players. Tipea:',r:'SELECT AVG(level) AS promedio FROM players',usa:['AS','AVG']},
{q:'Saca MAX(level) como maximo. Tipea:',r:'SELECT MAX(level) AS maximo FROM players',usa:['AS','MAX']},
{q:'Saca MIN(level) como minimo. Tipea:',r:'SELECT MIN(level) AS minimo FROM players',usa:['AS','MIN']},
{q:'Saca SUM(level) como suma. Tipea:',r:'SELECT SUM(level) AS suma FROM players',usa:['AS','SUM']},
{q:'Saca nickname como alias, level + 10 como bonus. Tipea:',r:'SELECT nickname AS alias, level + 10 AS bonus FROM players',usa:['AS']},
{q:'Saca UPPER(nickname) como alias_mayus. Tipea:',r:'SELECT UPPER(nickname) AS alias_mayus FROM players',usa:['AS','UPPER']},
{q:'Saca DISTINCT guild como gremio. Tipea:',r:'SELECT DISTINCT guild AS gremio FROM players',usa:['AS','DISTINCT']},
{q:'Saca nickname como alias donde level BETWEEN 10 AND 20. Tipea:',r:'SELECT nickname AS alias FROM players WHERE level BETWEEN 10 AND 20',usa:['AS','BETWEEN']},
{q:'BOSS: Saca guild como gremio, COUNT(*) como total donde level > 10 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY total DESC. Tipea:',r:'SELECT guild AS gremio, COUNT(*) AS total FROM players WHERE level > 10 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY total DESC',usa:['AS','GROUP BY','HAVING','ORDER BY']}
]},
{id:'G1',tier:'GREMIO',unlock:22,titulo:'GREMIO 1 - Quien SI jugo',historia:'Junta players con matches. 20 pasos.',pasos:[
{q:'Junta players con matches INNER JOIN. Tipea:',r:'SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id',usa:['INNER JOIN']},
{q:'Junta players con matches, solo score > 100. Tipea:',r:'SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id WHERE matches.score > 100',usa:['INNER JOIN','WHERE']},
{q:'Junta players con matches, solo score > 50 AND level > 10. Tipea:',r:'SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id WHERE matches.score > 50 AND players.level > 10',usa:['INNER JOIN','WHERE']},
{q:'Junta con JOIN corto. Tipea:',r:'SELECT players.nickname, matches.score FROM players JOIN matches ON players.id = matches.player_id',usa:['INNER JOIN']},
{q:'Junta y ordena por score DESC. Tipea:',r:'SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id ORDER BY matches.score DESC',usa:['INNER JOIN','ORDER BY']},
{q:'Junta y saca top 5 por score. Tipea:',r:'SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id ORDER BY matches.score DESC LIMIT 5',usa:['INNER JOIN','ORDER BY','LIMIT']},
{q:'Junta y cuenta matches por player. Tipea:',r:'SELECT players.nickname, COUNT(*) FROM players INNER JOIN matches ON players.id = matches.player_id GROUP BY players.nickname',usa:['INNER JOIN','GROUP BY']},
{q:'Junta y suma score por player. Tipea:',r:'SELECT players.nickname, SUM(matches.score) FROM players INNER JOIN matches ON players.id = matches.player_id GROUP BY players.nickname',usa:['INNER JOIN','GROUP BY','SUM']},
{q:'Junta y saca AVG score por player. Tipea:',r:'SELECT players.nickname, AVG(matches.score) FROM players INNER JOIN matches ON players.id = matches.player_id GROUP BY players.nickname',usa:['INNER JOIN','GROUP BY','AVG']},
{q:'Junta 3 tablas: players, matches, guilds. Tipea:',r:'SELECT players.nickname, matches.score, guilds.name FROM players INNER JOIN matches ON players.id = matches.player_id INNER JOIN guilds ON players.guild_id = guilds.id',usa:['INNER JOIN']},
{q:"Junta players con matches donde guild = 'Nova'. Tipea:",r:"SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id WHERE players.guild = 'Nova'",usa:['INNER JOIN','WHERE']},
{q:"Junta players con matches donde nickname LIKE 'N%'. Tipea:",r:"SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id WHERE players.nickname LIKE 'N%'",usa:['INNER JOIN','LIKE']},
{q:'Junta y filtra players con level BETWEEN 10 AND 20. Tipea:',r:'SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id WHERE players.level BETWEEN 10 AND 20',usa:['INNER JOIN','BETWEEN']},
{q:'Junta y usa alias p y m. Tipea:',r:'SELECT p.nickname, m.score FROM players p INNER JOIN matches m ON p.id = m.player_id',usa:['INNER JOIN','AS']},
{q:'Junta y saca DISTINCT nickname. Tipea:',r:'SELECT DISTINCT players.nickname FROM players INNER JOIN matches ON players.id = matches.player_id',usa:['INNER JOIN','DISTINCT']},
{q:'Junta y saca MAX score por player. Tipea:',r:'SELECT players.nickname, MAX(matches.score) FROM players INNER JOIN matches ON players.id = matches.player_id GROUP BY players.nickname',usa:['INNER JOIN','GROUP BY','MAX']},
{q:'Junta y saca players con mas de 5 matches HAVING. Tipea:',r:'SELECT players.nickname, COUNT(*) FROM players INNER JOIN matches ON players.id = matches.player_id GROUP BY players.nickname HAVING COUNT(*) > 5',usa:['INNER JOIN','GROUP BY','HAVING']},
{q:'Junta y ordena por total score DESC. Tipea:',r:'SELECT players.nickname, SUM(matches.score) FROM players INNER JOIN matches ON players.id = matches.player_id GROUP BY players.nickname ORDER BY SUM(matches.score) DESC',usa:['INNER JOIN','GROUP BY','ORDER BY']},
{q:'Junta y saca guild, SUM(score) GROUP BY guild. Tipea:',r:'SELECT players.guild, SUM(matches.score) FROM players INNER JOIN matches ON players.id = matches.player_id GROUP BY players.guild',usa:['INNER JOIN','GROUP BY']},
{q:'BOSS: Saca top 3 guilds por score total con JOIN + GROUP BY + HAVING + ORDER BY + LIMIT. Tipea:',r:'SELECT players.guild, SUM(matches.score) FROM players INNER JOIN matches ON players.id = matches.player_id GROUP BY players.guild HAVING SUM(matches.score) > 100 ORDER BY SUM(matches.score) DESC LIMIT 3',usa:['INNER JOIN','GROUP BY','HAVING','ORDER BY','LIMIT']}
]},
{id:'G2',tier:'GREMIO',unlock:22,titulo:'GREMIO 2 - Quien NUNCA jugo',historia:'TODOS los players aunque no hayan jugado. 20 pasos.',pasos:[
{q:'Junta players con matches LEFT JOIN. Tipea:',r:'SELECT players.nickname, matches.score FROM players LEFT JOIN matches ON players.id = matches.player_id',usa:['LEFT JOIN']},
{q:'Saca solo los que NUNCA jugaron. Tipea:',r:'SELECT players.nickname FROM players LEFT JOIN matches ON players.id = matches.player_id WHERE matches.player_id IS NULL',usa:['LEFT JOIN','WHERE']},
{q:'Saca solo los que SI jugaron con LEFT JOIN. Tipea:',r:'SELECT players.nickname FROM players LEFT JOIN matches ON players.id = matches.player_id WHERE matches.player_id IS NOT NULL',usa:['LEFT JOIN','WHERE']},
{q:'LEFT JOIN y ordena por nickname ASC. Tipea:',r:'SELECT players.nickname, matches.score FROM players LEFT JOIN matches ON players.id = matches.player_id ORDER BY players.nickname ASC',usa:['LEFT JOIN','ORDER BY']},
{q:'LEFT JOIN y cuenta matches por player. Tipea:',r:'SELECT players.nickname, COUNT(matches.id) FROM players LEFT JOIN matches ON players.id = matches.player_id GROUP BY players.nickname',usa:['LEFT JOIN','GROUP BY']},
{q:'LEFT JOIN con alias p y m. Tipea:',r:'SELECT p.nickname, m.score FROM players p LEFT JOIN matches m ON p.id = m.player_id',usa:['LEFT JOIN','AS']},
{q:'LEFT JOIN donde level > 10. Tipea:',r:'SELECT players.nickname, matches.score FROM players LEFT JOIN matches ON players.id = matches.player_id WHERE players.level > 10',usa:['LEFT JOIN','WHERE']},
{q:"LEFT JOIN donde nickname LIKE 'N%'. Tipea:",r:"SELECT players.nickname, matches.score FROM players LEFT JOIN matches ON players.id = matches.player_id WHERE players.nickname LIKE 'N%'",usa:['LEFT JOIN','LIKE']},
{q:'RIGHT JOIN players con matches. Tipea:',r:'SELECT players.nickname, matches.score FROM players RIGHT JOIN matches ON players.id = matches.player_id',usa:['RIGHT JOIN']},
{q:'FULL JOIN simulado con LEFT + UNION. Tipea:',r:'SELECT players.nickname, matches.score FROM players LEFT JOIN matches ON players.id = matches.player_id UNION SELECT players.nickname, matches.score FROM players RIGHT JOIN matches ON players.id = matches.player_id',usa:['LEFT JOIN','UNION']},
{q:'LEFT JOIN y saca COALESCE(score, 0). Tipea:',r:'SELECT players.nickname, COALESCE(matches.score, 0) FROM players LEFT JOIN matches ON players.id = matches.player_id',usa:['LEFT JOIN','COALESCE']},
{q:{sqlite:'LEFT JOIN y saca IFNULL(score, 0). Tipea:',postgres:'LEFT JOIN y saca COALESCE(score, 0), porque IFNULL no existe en Postgres. Tipea:'},r:{sqlite:'SELECT players.nickname, IFNULL(matches.score, 0) FROM players LEFT JOIN matches ON players.id = matches.player_id',postgres:'SELECT players.nickname, COALESCE(matches.score, 0) FROM players LEFT JOIN matches ON players.id = matches.player_id'},usa:['LEFT JOIN']},
{q:"LEFT JOIN y filtra guild Nova. Tipea:",r:"SELECT players.nickname, matches.score FROM players LEFT JOIN matches ON players.id = matches.player_id WHERE players.guild = 'Nova'",usa:['LEFT JOIN','WHERE']},
{q:'LEFT JOIN y saca DISTINCT nickname. Tipea:',r:'SELECT DISTINCT players.nickname FROM players LEFT JOIN matches ON players.id = matches.player_id',usa:['LEFT JOIN','DISTINCT']},
{q:'LEFT JOIN y saca top 5. Tipea:',r:'SELECT players.nickname, matches.score FROM players LEFT JOIN matches ON players.id = matches.player_id LIMIT 5',usa:['LEFT JOIN','LIMIT']},
{q:'LEFT JOIN guilds con players. Tipea:',r:'SELECT guilds.name, players.nickname FROM guilds LEFT JOIN players ON guilds.id = players.guild_id',usa:['LEFT JOIN']},
{q:'Saca guilds sin players. Tipea:',r:'SELECT guilds.name FROM guilds LEFT JOIN players ON guilds.id = players.guild_id WHERE players.id IS NULL',usa:['LEFT JOIN','WHERE']},
{q:'LEFT JOIN y SUM score por player. Tipea:',r:'SELECT players.nickname, SUM(matches.score) FROM players LEFT JOIN matches ON players.id = matches.player_id GROUP BY players.nickname',usa:['LEFT JOIN','GROUP BY']},
{q:'LEFT JOIN y HAVING COUNT < 1. Tipea:',r:'SELECT players.nickname, COUNT(matches.id) FROM players LEFT JOIN matches ON players.id = matches.player_id GROUP BY players.nickname HAVING COUNT(matches.id) < 1',usa:['LEFT JOIN','GROUP BY','HAVING']},
{q:'BOSS: Saca players sin jugar, ordenados, con LEFT JOIN + WHERE IS NULL + ORDER BY. Tipea:',r:'SELECT players.nickname FROM players LEFT JOIN matches ON players.id = matches.player_id WHERE matches.player_id IS NULL ORDER BY players.nickname ASC',usa:['LEFT JOIN','WHERE','ORDER BY']}
]},
{id:'G3',tier:'GREMIO',unlock:22,titulo:'GREMIO 3 - Junta listas',historia:'Pega listas sin repetidos. 20 pasos.',pasos:[
{q:'Pega nickname de gods y champions UNION. Tipea:',r:'SELECT nickname FROM gods UNION SELECT nickname FROM champions',usa:['UNION']},
{q:'Pega nickname UNION ALL. Tipea:',r:'SELECT nickname FROM gods UNION ALL SELECT nickname FROM champions',usa:['UNION ALL']},
{q:'Pega nickname de players y gods UNION. Tipea:',r:'SELECT nickname FROM players UNION SELECT nickname FROM gods',usa:['UNION']},
{q:'Pega guild de players y warriors UNION. Tipea:',r:'SELECT guild FROM players UNION SELECT guild FROM warriors',usa:['UNION']},
{q:'Pega nickname UNION ORDER BY nickname. Tipea:',r:'SELECT nickname FROM gods UNION SELECT nickname FROM champions ORDER BY nickname ASC',usa:['UNION','ORDER BY']},
{q:'Pega nickname UNION LIMIT 5. Tipea:',r:'SELECT nickname FROM gods UNION SELECT nickname FROM champions LIMIT 5',usa:['UNION','LIMIT']},
{q:'Pega nickname de 3 tablas UNION. Tipea:',r:'SELECT nickname FROM gods UNION SELECT nickname FROM champions UNION SELECT nickname FROM players',usa:['UNION']},
{q:'Pega nickname donde level > 10 UNION. Tipea:',r:'SELECT nickname FROM players WHERE level > 10 UNION SELECT nickname FROM gods',usa:['UNION','WHERE']},
{q:'Pega nickname con alias UNION. Tipea:',r:'SELECT nickname AS nombre FROM gods UNION SELECT nickname AS nombre FROM champions',usa:['UNION','AS']},
{q:'INTERSECT: nickname en players y champions. Tipea:',r:'SELECT nickname FROM players INTERSECT SELECT nickname FROM champions',usa:['INTERSECT']},
{q:'EXCEPT: nickname en players pero no en champions. Tipea:',r:'SELECT nickname FROM players EXCEPT SELECT nickname FROM champions',usa:['EXCEPT']},
{q:'UNION con COUNT, subconsulta con alias todos. Tipea:',r:'SELECT COUNT(*) FROM (SELECT nickname FROM gods UNION SELECT nickname FROM champions) AS todos',usa:['UNION','COUNT']},
{q:'Pega level de players y warriors UNION. Tipea:',r:'SELECT level FROM players UNION SELECT level FROM warriors',usa:['UNION']},
{q:'Pega nickname UNION con DISTINCT implicito. Tipea:',r:'SELECT DISTINCT nickname FROM gods UNION SELECT DISTINCT nickname FROM champions',usa:['UNION','DISTINCT']},
{q:"Pega nickname UNION ALL y filtra LIKE N%. Tipea:",r:"SELECT nickname FROM gods WHERE nickname LIKE 'N%' UNION ALL SELECT nickname FROM champions WHERE nickname LIKE 'N%'",usa:['UNION ALL','LIKE']},
{q:'Pega nickname de gods UNION y saca COUNT por nombre, subconsulta con alias todos. Tipea:',r:'SELECT nickname, COUNT(*) FROM (SELECT nickname FROM gods UNION ALL SELECT nickname FROM champions) AS todos GROUP BY nickname',usa:['UNION ALL','GROUP BY']},
{q:'UNION de guilds ordenado DESC. Tipea:',r:'SELECT guild FROM players UNION SELECT guild FROM warriors ORDER BY guild DESC',usa:['UNION','ORDER BY']},
{q:'UNION de nickname y guild. Tipea:',r:'SELECT nickname FROM players UNION SELECT guild FROM warriors',usa:['UNION']},
{q:"Pega nickname UNION con WHERE IN. Tipea:",r:"SELECT nickname FROM gods WHERE nickname IN ('Nova','Rex') UNION SELECT nickname FROM champions WHERE nickname IN ('Nova','Rex')",usa:['UNION','IN']},
{q:'BOSS: Pega top 10 nickname de 3 tablas UNION + ORDER BY + LIMIT. Tipea:',r:'SELECT nickname FROM gods UNION SELECT nickname FROM champions UNION SELECT nickname FROM players ORDER BY nickname ASC LIMIT 10',usa:['UNION','ORDER BY','LIMIT']}
]},
{id:'G4',tier:'GREMIO',unlock:22,titulo:'GREMIO 4 - Maestro y aprendiz',historia:'Saca assassin y su mentor. 20 pasos.',pasos:[
{q:'Saca assassin y mentor de assassins. Tipea:',r:'SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id',usa:['AUTOJOIN']},
{q:'Saca assassin y mentor con LEFT JOIN. Tipea:',r:'SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id',usa:['AUTOJOIN','LEFT JOIN']},
{q:'Saca assassins sin mentor. Tipea:',r:'SELECT a.nickname AS assassin FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id WHERE b.id IS NULL',usa:['AUTOJOIN','LEFT JOIN']},
{q:'Saca assassin, mentor y level del mentor. Tipea:',r:'SELECT a.nickname AS assassin, b.nickname AS mentor, b.level FROM assassins a JOIN assassins b ON a.mentor_id = b.id',usa:['AUTOJOIN']},
{q:'Saca assassin donde mentor level > 20. Tipea:',r:'SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id WHERE b.level > 20',usa:['AUTOJOIN','WHERE']},
{q:'Saca assassin ORDER BY assassin ASC. Tipea:',r:'SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id ORDER BY assassin ASC',usa:['AUTOJOIN','ORDER BY']},
{q:'Saca assassin y mentor con INNER JOIN escrito completo. Tipea:',r:'SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a INNER JOIN assassins b ON a.mentor_id = b.id',usa:['AUTOJOIN']},
{q:'Saca players y su referido. Tipea:',r:'SELECT a.nickname AS player, b.nickname AS referido FROM players a JOIN players b ON a.referido_id = b.id',usa:['AUTOJOIN']},
{q:'Saca players y su referido con LEFT JOIN. Tipea:',r:'SELECT a.nickname AS player, b.nickname AS referido FROM players a LEFT JOIN players b ON a.referido_id = b.id',usa:['AUTOJOIN','LEFT JOIN']},
{q:'Saca assassin y mentor donde assassin level > mentor level. Tipea:',r:'SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id WHERE a.level > b.level',usa:['AUTOJOIN','WHERE']},
{q:'Saca assassin y mentor donde mismo guild. Tipea:',r:'SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id WHERE a.guild = b.guild',usa:['AUTOJOIN','WHERE']},
{q:'Saca COUNT de aprendices por mentor. Tipea:',r:'SELECT b.nickname AS mentor, COUNT(*) FROM assassins a JOIN assassins b ON a.mentor_id = b.id GROUP BY b.nickname',usa:['AUTOJOIN','GROUP BY']},
{q:'Saca mentor con mas de 2 aprendices HAVING. Tipea:',r:'SELECT b.nickname AS mentor, COUNT(*) FROM assassins a JOIN assassins b ON a.mentor_id = b.id GROUP BY b.nickname HAVING COUNT(*) > 2',usa:['AUTOJOIN','GROUP BY','HAVING']},
{q:'Saca assassin, mentor, guild del assassin. Tipea:',r:'SELECT a.nickname AS assassin, b.nickname AS mentor, a.guild FROM assassins a JOIN assassins b ON a.mentor_id = b.id',usa:['AUTOJOIN']},
{q:"Saca assassin donde mentor LIKE N%. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id WHERE b.nickname LIKE 'N%'",usa:['AUTOJOIN','LIKE']},
{q:'Saca assassin y mentor LIMIT 5. Tipea:',r:'SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id LIMIT 5',usa:['AUTOJOIN','LIMIT']},
{q:'Saca assassin, mentor y diferencia de level. Tipea:',r:'SELECT a.nickname AS assassin, b.nickname AS mentor, b.level - a.level AS diff FROM assassins a JOIN assassins b ON a.mentor_id = b.id',usa:['AUTOJOIN']},
{q:'Saca assassin sin mentor con LEFT JOIN + IS NULL. Tipea:',r:'SELECT a.nickname AS assassin FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id WHERE b.id IS NULL ORDER BY a.nickname ASC',usa:['AUTOJOIN','LEFT JOIN','ORDER BY']},
{q:'Saca mentor, COUNT aprendices ORDER BY COUNT DESC. Tipea:',r:'SELECT b.nickname AS mentor, COUNT(*) AS total FROM assassins a JOIN assassins b ON a.mentor_id = b.id GROUP BY b.nickname ORDER BY total DESC',usa:['AUTOJOIN','GROUP BY','ORDER BY']},
{q:'BOSS: Saca mentor, COUNT aprendices con HAVING > 1 ORDER BY total DESC LIMIT 3. Tipea:',r:'SELECT b.nickname AS mentor, COUNT(*) AS total FROM assassins a JOIN assassins b ON a.mentor_id = b.id GROUP BY b.nickname HAVING COUNT(*) > 1 ORDER BY total DESC LIMIT 3',usa:['AUTOJOIN','GROUP BY','HAVING','ORDER BY','LIMIT']}
]},
{id:'G5',tier:'GREMIO',unlock:22,titulo:'GREMIO 5 - Cuenta tu ejercito',historia:'Cuenta warriors por guild. 20 pasos.',pasos:[
{q:'Cuenta warriors por guild GROUP BY. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild',usa:['GROUP BY']},
{q:'Cuenta players por guild GROUP BY. Tipea:',r:'SELECT guild, COUNT(*) FROM players GROUP BY guild',usa:['GROUP BY']},
{q:'Saca guild, AVG(power) de warriors GROUP BY guild. Tipea:',r:'SELECT guild, AVG(power) FROM warriors GROUP BY guild',usa:['GROUP BY','AVG']},
{q:'Saca guild, MAX(power) GROUP BY guild. Tipea:',r:'SELECT guild, MAX(power) FROM warriors GROUP BY guild',usa:['GROUP BY','MAX']},
{q:'Saca guild, MIN(power) GROUP BY guild. Tipea:',r:'SELECT guild, MIN(power) FROM warriors GROUP BY guild',usa:['GROUP BY','MIN']},
{q:'Saca guild, SUM(power) GROUP BY guild. Tipea:',r:'SELECT guild, SUM(power) FROM warriors GROUP BY guild',usa:['GROUP BY','SUM']},
{q:'Saca guild, COUNT(*) donde power > 50 GROUP BY guild. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors WHERE power > 50 GROUP BY guild',usa:['WHERE','GROUP BY']},
{q:'Saca guild, COUNT(*) GROUP BY guild HAVING COUNT(*) > 2. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild HAVING COUNT(*) > 2',usa:['GROUP BY','HAVING']},
{q:'Saca guild, COUNT(*) GROUP BY guild ORDER BY COUNT(*) DESC. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild ORDER BY COUNT(*) DESC',usa:['GROUP BY','ORDER BY']},
{q:'Saca guild, COUNT(*) GROUP BY guild ORDER BY COUNT(*) DESC LIMIT 3. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild ORDER BY COUNT(*) DESC LIMIT 3',usa:['GROUP BY','ORDER BY','LIMIT']},
{q:'Saca guild, AVG(level) de players GROUP BY guild. Tipea:',r:'SELECT guild, AVG(level) FROM players GROUP BY guild',usa:['GROUP BY','AVG']},
{q:'Saca guild, COUNT(*) AS total GROUP BY guild. Tipea:',r:'SELECT guild AS gremio, COUNT(*) AS total FROM warriors GROUP BY guild',usa:['GROUP BY','AS']},
{q:'Saca level, COUNT(*) de players GROUP BY level. Tipea:',r:'SELECT level, COUNT(*) FROM players GROUP BY level',usa:['GROUP BY']},
{q:'Saca guild, level, COUNT(*) GROUP BY guild, level. Tipea:',r:'SELECT guild, level, COUNT(*) FROM players GROUP BY guild, level',usa:['GROUP BY']},
{q:"Saca guild, COUNT(*) donde nickname LIKE 'N%' GROUP BY guild. Tipea:",r:"SELECT guild, COUNT(*) FROM players WHERE nickname LIKE 'N%' GROUP BY guild",usa:['GROUP BY','LIKE']},
{q:'Saca guild, SUM(score) de matches GROUP BY guild. Tipea:',r:'SELECT players.guild, SUM(matches.score) FROM players INNER JOIN matches ON players.id = matches.player_id GROUP BY players.guild',usa:['INNER JOIN','GROUP BY']},
{q:'Saca guild, COUNT(DISTINCT nickname) GROUP BY guild. Tipea:',r:'SELECT guild, COUNT(DISTINCT nickname) FROM players GROUP BY guild',usa:['GROUP BY','DISTINCT']},
{q:'Saca guild, AVG(power) HAVING AVG(power) > 60. Tipea:',r:'SELECT guild, AVG(power) FROM warriors GROUP BY guild HAVING AVG(power) > 60',usa:['GROUP BY','HAVING','AVG']},
{q:'Saca guild, SUM(power) HAVING SUM(power) > 500. Tipea:',r:'SELECT guild, SUM(power) FROM warriors GROUP BY guild HAVING SUM(power) > 500',usa:['GROUP BY','HAVING','SUM']},
{q:'BOSS: Saca guild, COUNT(*), AVG(power) donde power > 50 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY AVG(power) DESC. Tipea:',r:'SELECT guild, COUNT(*), AVG(power) FROM warriors WHERE power > 50 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY AVG(power) DESC',usa:['WHERE','GROUP BY','HAVING','ORDER BY']}
]},
{id:'J1',tier:'JEFE FINAL',unlock:22,titulo:'JEFE FINAL 1 - Ranking',historia:'Ranking de gremios. 20 pasos.',pasos:[
{q:'Saca guild con mas de 2 warriors, ordenado DESC. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild HAVING COUNT(*) > 2 ORDER BY COUNT(*) DESC',usa:['GROUP BY','HAVING','ORDER BY']},
{q:'Saca guild, COUNT(*) GROUP BY guild HAVING COUNT(*) > 1. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild HAVING COUNT(*) > 1',usa:['GROUP BY','HAVING']},
{q:'Saca guild, COUNT(*) GROUP BY guild HAVING COUNT(*) > 5. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild HAVING COUNT(*) > 5',usa:['GROUP BY','HAVING']},
{q:'Saca guild, AVG(power) GROUP BY guild HAVING AVG(power) > 60. Tipea:',r:'SELECT guild, AVG(power) FROM warriors GROUP BY guild HAVING AVG(power) > 60',usa:['GROUP BY','HAVING','AVG']},
{q:'Saca guild, SUM(power) GROUP BY guild HAVING SUM(power) > 500. Tipea:',r:'SELECT guild, SUM(power) FROM warriors GROUP BY guild HAVING SUM(power) > 500',usa:['GROUP BY','HAVING','SUM']},
{q:'Saca guild, MAX(power) GROUP BY guild HAVING MAX(power) > 100. Tipea:',r:'SELECT guild, MAX(power) FROM warriors GROUP BY guild HAVING MAX(power) > 100',usa:['GROUP BY','HAVING','MAX']},
{q:'Saca guild, COUNT(*) donde power > 50 GROUP BY guild HAVING COUNT(*) > 1. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors WHERE power > 50 GROUP BY guild HAVING COUNT(*) > 1',usa:['WHERE','GROUP BY','HAVING']},
{q:'Saca guild, COUNT(*) GROUP BY guild ORDER BY COUNT(*) ASC. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild ORDER BY COUNT(*) ASC',usa:['GROUP BY','ORDER BY']},
{q:'Saca guild, COUNT(*) GROUP BY guild ORDER BY COUNT(*) DESC LIMIT 3. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild ORDER BY COUNT(*) DESC LIMIT 3',usa:['GROUP BY','ORDER BY','LIMIT']},
{q:{sqlite:'Saca guild, COUNT(*) AS total GROUP BY guild HAVING total > 2. Tipea:',postgres:'Saca guild, COUNT(*) AS total GROUP BY guild HAVING COUNT(*) > 2, sin usar el alias. Tipea:'},r:{sqlite:'SELECT guild, COUNT(*) AS total FROM warriors GROUP BY guild HAVING total > 2',postgres:'SELECT guild, COUNT(*) AS total FROM warriors GROUP BY guild HAVING COUNT(*) > 2'},usa:['GROUP BY','HAVING']},
{q:'Saca guild, COUNT(DISTINCT nickname) GROUP BY guild HAVING COUNT(DISTINCT nickname) > 2. Tipea:',r:'SELECT guild, COUNT(DISTINCT nickname) FROM warriors GROUP BY guild HAVING COUNT(DISTINCT nickname) > 2',usa:['GROUP BY','HAVING','DISTINCT']},
{q:'Saca guild, AVG(power) GROUP BY guild ORDER BY AVG(power) DESC. Tipea:',r:'SELECT guild, AVG(power) FROM warriors GROUP BY guild ORDER BY AVG(power) DESC',usa:['GROUP BY','ORDER BY','AVG']},
{q:'Saca guild, SUM(power) GROUP BY guild ORDER BY SUM(power) DESC. Tipea:',r:'SELECT guild, SUM(power) FROM warriors GROUP BY guild ORDER BY SUM(power) DESC',usa:['GROUP BY','ORDER BY','SUM']},
{q:"Saca guild, COUNT(*) donde guild IN ('Nova','Rex') GROUP BY guild HAVING COUNT(*) > 1. Tipea:",r:"SELECT guild, COUNT(*) FROM warriors WHERE guild IN ('Nova', 'Rex') GROUP BY guild HAVING COUNT(*) > 1",usa:['WHERE','GROUP BY','HAVING','IN']},
{q:'Saca guild, COUNT(*) donde level BETWEEN 10 AND 20 GROUP BY guild HAVING COUNT(*) > 1. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors WHERE level BETWEEN 10 AND 20 GROUP BY guild HAVING COUNT(*) > 1',usa:['WHERE','GROUP BY','HAVING','BETWEEN']},
{q:'Saca guild, COUNT(*) GROUP BY guild HAVING COUNT(*) BETWEEN 2 AND 10. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild HAVING COUNT(*) BETWEEN 2 AND 10',usa:['GROUP BY','HAVING','BETWEEN']},
{q:'Saca guild, COUNT(*) GROUP BY guild HAVING COUNT(*) > 2 AND AVG(power) > 50. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild HAVING COUNT(*) > 2 AND AVG(power) > 50',usa:['GROUP BY','HAVING']},
{q:'Saca guild, COUNT(*) de warriors con JOIN a guilds GROUP BY. Tipea:',r:'SELECT guilds.name, COUNT(*) FROM warriors INNER JOIN guilds ON warriors.guild_id = guilds.id GROUP BY guilds.name HAVING COUNT(*) > 2',usa:['INNER JOIN','GROUP BY','HAVING']},
{q:'Saca guild, COUNT(*) GROUP BY guild HAVING COUNT(*) > 2 ORDER BY COUNT(*) DESC, guild ASC. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild HAVING COUNT(*) > 2 ORDER BY COUNT(*) DESC, guild ASC',usa:['GROUP BY','HAVING','ORDER BY']},
{q:'BOSS: Saca guild, COUNT(*), AVG(power) donde power > 50 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY AVG(power) DESC LIMIT 3. Tipea:',r:'SELECT guild, COUNT(*), AVG(power) FROM warriors WHERE power > 50 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY AVG(power) DESC LIMIT 3',usa:['WHERE','GROUP BY','HAVING','ORDER BY','LIMIT']}
]},
{id:'J2',tier:'JEFE FINAL',unlock:22,titulo:'JEFE FINAL 2 - Proyecto indie',historia:'Reporte completo. 20 pasos.',pasos:[
{q:'Saca guild, COUNT(*) de warriors con power > 50, solo guilds con mas de 1, ordenado DESC. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors WHERE power > 50 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC',usa:['WHERE','GROUP BY','HAVING','ORDER BY']},
{q:'Saca guild, COUNT(*) donde power > 100 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors WHERE power > 100 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC',usa:['WHERE','GROUP BY','HAVING','ORDER BY']},
{q:'Saca guild, AVG(power) donde power > 50 GROUP BY guild HAVING AVG(power) > 60 ORDER BY AVG(power) DESC. Tipea:',r:'SELECT guild, AVG(power) FROM warriors WHERE power > 50 GROUP BY guild HAVING AVG(power) > 60 ORDER BY AVG(power) DESC',usa:['WHERE','GROUP BY','HAVING','ORDER BY','AVG']},
{q:'Saca guild, SUM(power) donde power > 50 GROUP BY guild HAVING SUM(power) > 200 ORDER BY SUM(power) DESC. Tipea:',r:'SELECT guild, SUM(power) FROM warriors WHERE power > 50 GROUP BY guild HAVING SUM(power) > 200 ORDER BY SUM(power) DESC',usa:['WHERE','GROUP BY','HAVING','ORDER BY','SUM']},
{q:'Saca guild, COUNT(*) donde level > 10 GROUP BY guild HAVING COUNT(*) > 2 ORDER BY COUNT(*) DESC. Tipea:',r:'SELECT guild, COUNT(*) FROM players WHERE level > 10 GROUP BY guild HAVING COUNT(*) > 2 ORDER BY COUNT(*) DESC',usa:['WHERE','GROUP BY','HAVING','ORDER BY']},
{q:"Saca guild, COUNT(*) donde nickname LIKE 'N%' GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC. Tipea:",r:"SELECT guild, COUNT(*) FROM players WHERE nickname LIKE 'N%' GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC",usa:['WHERE','GROUP BY','HAVING','ORDER BY','LIKE']},
{q:"Saca guild, COUNT(*) donde guild IN ('Nova','Rex') GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC. Tipea:",r:"SELECT guild, COUNT(*) FROM warriors WHERE guild IN ('Nova', 'Rex') GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC",usa:['WHERE','GROUP BY','HAVING','ORDER BY','IN']},
{q:'Saca guild, COUNT(*) donde power BETWEEN 50 AND 100 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors WHERE power BETWEEN 50 AND 100 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC',usa:['WHERE','GROUP BY','HAVING','ORDER BY','BETWEEN']},
{q:'Saca guild, COUNT(*) GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) ASC LIMIT 5. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) ASC LIMIT 5',usa:['GROUP BY','HAVING','ORDER BY','LIMIT']},
{q:{sqlite:'Saca guild, COUNT(*) AS total GROUP BY guild HAVING total > 2 ORDER BY total DESC. Tipea:',postgres:'Saca guild, COUNT(*) AS total GROUP BY guild HAVING COUNT(*) > 2 ORDER BY total DESC, sin alias en HAVING. Tipea:'},r:{sqlite:'SELECT guild, COUNT(*) AS total FROM warriors GROUP BY guild HAVING total > 2 ORDER BY total DESC',postgres:'SELECT guild, COUNT(*) AS total FROM warriors GROUP BY guild HAVING COUNT(*) > 2 ORDER BY total DESC'},usa:['GROUP BY','HAVING','ORDER BY','AS']},
{q:{sqlite:'Saca guild, AVG(power) AS prom GROUP BY guild HAVING prom > 60 ORDER BY prom DESC. Tipea:',postgres:'Saca guild, AVG(power) AS prom GROUP BY guild HAVING AVG(power) > 60 ORDER BY prom DESC, sin alias en HAVING. Tipea:'},r:{sqlite:'SELECT guild, AVG(power) AS prom FROM warriors GROUP BY guild HAVING prom > 60 ORDER BY prom DESC',postgres:'SELECT guild, AVG(power) AS prom FROM warriors GROUP BY guild HAVING AVG(power) > 60 ORDER BY prom DESC'},usa:['GROUP BY','HAVING','ORDER BY','AS','AVG']},
{q:'Saca guild, COUNT(*) con JOIN players-matches GROUP BY guild HAVING COUNT(*) > 5 ORDER BY COUNT(*) DESC. Tipea:',r:'SELECT players.guild, COUNT(*) FROM players INNER JOIN matches ON players.id = matches.player_id GROUP BY players.guild HAVING COUNT(*) > 5 ORDER BY COUNT(*) DESC',usa:['INNER JOIN','GROUP BY','HAVING','ORDER BY']},
{q:'Saca guild, SUM(score) con JOIN GROUP BY guild HAVING SUM(score) > 500 ORDER BY SUM(score) DESC. Tipea:',r:'SELECT players.guild, SUM(matches.score) FROM players INNER JOIN matches ON players.id = matches.player_id GROUP BY players.guild HAVING SUM(matches.score) > 500 ORDER BY SUM(matches.score) DESC',usa:['INNER JOIN','GROUP BY','HAVING','ORDER BY']},
{q:'Saca guild, COUNT(*) donde power > 50 AND level > 10 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors WHERE power > 50 AND level > 10 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC',usa:['WHERE','GROUP BY','HAVING','ORDER BY']},
{q:'Saca guild, COUNT(*) GROUP BY guild HAVING COUNT(*) > 1 AND AVG(power) > 50 ORDER BY COUNT(*) DESC. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild HAVING COUNT(*) > 1 AND AVG(power) > 50 ORDER BY COUNT(*) DESC',usa:['GROUP BY','HAVING','ORDER BY']},
{q:'Saca guild, COUNT(*) GROUP BY guild, level HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC. Tipea:',r:'SELECT guild, level, COUNT(*) FROM warriors GROUP BY guild, level HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC',usa:['GROUP BY','HAVING','ORDER BY']},
{q:'Saca DISTINCT guild, COUNT(*) GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC. Tipea:',r:'SELECT DISTINCT guild, COUNT(*) FROM warriors GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC',usa:['DISTINCT','GROUP BY','HAVING','ORDER BY']},
{q:'Saca guild, COUNT(*) donde power > 50 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC LIMIT 3. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors WHERE power > 50 GROUP BY guild HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC LIMIT 3',usa:['WHERE','GROUP BY','HAVING','ORDER BY','LIMIT']},
{q:'Saca guild, COUNT(*), AVG(power) GROUP BY guild HAVING COUNT(*) > 1 ORDER BY AVG(power) DESC. Tipea:',r:'SELECT guild, COUNT(*), AVG(power) FROM warriors GROUP BY guild HAVING COUNT(*) > 1 ORDER BY AVG(power) DESC',usa:['GROUP BY','HAVING','ORDER BY','AVG']},
{q:'BOSS FINAL: Saca guild, COUNT(*), SUM(power), AVG(power) donde power > 50 GROUP BY guild HAVING COUNT(*) > 1 AND AVG(power) > 60 ORDER BY SUM(power) DESC LIMIT 3. Tipea:',r:'SELECT guild, COUNT(*), SUM(power), AVG(power) FROM warriors WHERE power > 50 GROUP BY guild HAVING COUNT(*) > 1 AND AVG(power) > 60 ORDER BY SUM(power) DESC LIMIT 3',usa:['WHERE','GROUP BY','HAVING','ORDER BY','SUM','AVG']}
]},
{id:'J3',tier:'JEFE FINAL',unlock:22,titulo:'JEFE FINAL 3 - Boss de Bosses',historia:'Top sin repetidos, ordenados. 20 pasos.',pasos:[
{q:'Saca DISTINCT guild de warriors ordenado por guild ASC. Tipea:',r:'SELECT DISTINCT guild FROM warriors ORDER BY guild ASC',usa:['DISTINCT','ORDER BY']},
{q:'Saca DISTINCT guild de warriors ordenado DESC. Tipea:',r:'SELECT DISTINCT guild FROM warriors ORDER BY guild DESC',usa:['DISTINCT','ORDER BY']},
{q:'Saca DISTINCT nickname de players. Tipea:',r:'SELECT DISTINCT nickname FROM players',usa:['DISTINCT']},
{q:'Saca DISTINCT guild de players. Tipea:',r:'SELECT DISTINCT guild FROM players',usa:['DISTINCT']},
{q:'Saca DISTINCT level de players ORDER BY level ASC. Tipea:',r:'SELECT DISTINCT level FROM players ORDER BY level ASC',usa:['DISTINCT','ORDER BY']},
{q:'Saca DISTINCT guild donde power > 50. Tipea:',r:'SELECT DISTINCT guild FROM warriors WHERE power > 50',usa:['DISTINCT','WHERE']},
{q:"Saca DISTINCT guild donde nickname LIKE 'N%'. Tipea:",r:"SELECT DISTINCT guild FROM players WHERE nickname LIKE 'N%'",usa:['DISTINCT','LIKE']},
{q:'Saca DISTINCT guild, level de warriors. Tipea:',r:'SELECT DISTINCT guild, level FROM warriors',usa:['DISTINCT']},
{q:'Saca DISTINCT guild ORDER BY guild ASC LIMIT 5. Tipea:',r:'SELECT DISTINCT guild FROM warriors ORDER BY guild ASC LIMIT 5',usa:['DISTINCT','ORDER BY','LIMIT']},
{q:'Saca COUNT(DISTINCT guild) de warriors. Tipea:',r:'SELECT COUNT(DISTINCT guild) FROM warriors',usa:['COUNT','DISTINCT']},
{q:'Saca COUNT(DISTINCT nickname) de players. Tipea:',r:'SELECT COUNT(DISTINCT nickname) FROM players',usa:['COUNT','DISTINCT']},
{q:'Saca DISTINCT guild con JOIN players-matches. Tipea:',r:'SELECT DISTINCT players.guild FROM players INNER JOIN matches ON players.id = matches.player_id',usa:['DISTINCT','INNER JOIN']},
{q:'Saca DISTINCT guild donde level BETWEEN 10 AND 20 ORDER BY guild ASC. Tipea:',r:'SELECT DISTINCT guild FROM players WHERE level BETWEEN 10 AND 20 ORDER BY guild ASC',usa:['DISTINCT','BETWEEN','ORDER BY']},
{q:"Saca DISTINCT guild donde guild IN ('Nova','Rex') ORDER BY guild ASC. Tipea:",r:"SELECT DISTINCT guild FROM warriors WHERE guild IN ('Nova', 'Rex') ORDER BY guild ASC",usa:['DISTINCT','IN','ORDER BY']},
{q:'Saca DISTINCT nickname AS alias ORDER BY alias ASC. Tipea:',r:'SELECT DISTINCT nickname AS alias FROM players ORDER BY alias ASC',usa:['DISTINCT','AS','ORDER BY']},
{q:'Saca DISTINCT guild, COUNT(*) GROUP BY guild. Tipea:',r:'SELECT DISTINCT guild, COUNT(*) FROM warriors GROUP BY guild',usa:['DISTINCT','GROUP BY']},
{q:'Saca DISTINCT guild GROUP BY guild HAVING COUNT(*) > 1 ORDER BY guild ASC. Tipea:',r:'SELECT DISTINCT guild FROM warriors GROUP BY guild HAVING COUNT(*) > 1 ORDER BY guild ASC',usa:['DISTINCT','GROUP BY','HAVING','ORDER BY']},
{q:'Saca DISTINCT guild UNION DISTINCT guild. Tipea:',r:'SELECT DISTINCT guild FROM players UNION SELECT DISTINCT guild FROM warriors',usa:['DISTINCT','UNION']},
{q:'Saca DISTINCT guild ORDER BY guild ASC. Tipea:',r:'SELECT DISTINCT guild FROM warriors ORDER BY guild ASC',usa:['DISTINCT','ORDER BY']},
{q:'BOSS FINAL: Saca DISTINCT guild de warriors donde power > 50 ORDER BY guild ASC LIMIT 10. Tipea:',r:'SELECT DISTINCT guild FROM warriors WHERE power > 50 ORDER BY guild ASC LIMIT 10',usa:['DISTINCT','WHERE','ORDER BY','LIMIT']}]},
 {id:'L1',tier:'LEGEND',unlock:22,titulo:'LEGEND 1 - Top y conteo',historia:'Eres analista: top 5 y conteos. 20 pasos.',pasos:[
  {q:'Saca top 5 ORDER BY level DESC LIMIT 5. Tipea:',r:'SELECT * FROM players ORDER BY level DESC LIMIT 5',usa:['ORDER BY','LIMIT']},
  {q:'Saca COUNT(*) de players. Tipea:',r:'SELECT COUNT(*) FROM players',usa:['COUNT']},
  {q:'Saca AVG(level) de players. Tipea:',r:'SELECT AVG(level) FROM players',usa:['AVG']},
  {q:'Saca SUM(power) de warriors. Tipea:',r:'SELECT SUM(power) FROM warriors',usa:['SUM']},
  {q:'Saca players LIMIT 10. Tipea:',r:'SELECT * FROM players LIMIT 10',usa:['LIMIT']},
  {q:'Saca COUNT(*) donde level > 10. Tipea:',r:'SELECT COUNT(*) FROM players WHERE level > 10',usa:['COUNT','WHERE']},
  {q:'Saca MIN(power), MAX(power) de warriors. Tipea:',r:'SELECT MIN(power), MAX(power) FROM warriors',usa:['MIN','MAX']},
  {q:'Saca players ORDER BY level DESC LIMIT 3. Tipea:',r:'SELECT * FROM players ORDER BY level DESC LIMIT 3',usa:['ORDER BY','LIMIT']},
  {q:'Saca COUNT(DISTINCT guild) de warriors. Tipea:',r:'SELECT COUNT(DISTINCT guild) FROM warriors',usa:['COUNT','DISTINCT']},
  {q:"Saca AVG(power) donde guild = 'Nova'. Tipea:",r:"SELECT AVG(power) FROM warriors WHERE guild = 'Nova'",usa:['AVG','WHERE']},
  {q:'Saca top 10 matches ORDER BY score DESC LIMIT 10. Tipea:',r:'SELECT * FROM matches ORDER BY score DESC LIMIT 10',usa:['ORDER BY','LIMIT']},
  {q:'Saca SUM(score) donde score > 100. Tipea:',r:'SELECT SUM(score) FROM matches WHERE score > 100',usa:['SUM','WHERE']},
  {q:'Saca players LIMIT 5 OFFSET 5. Tipea:',r:'SELECT * FROM players ORDER BY level DESC LIMIT 5 OFFSET 5',usa:['LIMIT','OFFSET']},
  {q:'Saca guild, COUNT(*) GROUP BY guild LIMIT 3. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild LIMIT 3',usa:['GROUP BY','LIMIT']},
  {q:'Saca AVG(level) AS prom de players. Tipea:',r:'SELECT AVG(level) AS prom FROM players',usa:['AVG','AS']},
  {q:'Saca COUNT(*) AS total de warriors. Tipea:',r:'SELECT COUNT(*) AS total FROM warriors',usa:['COUNT','AS']},
  {q:'Saca warriors donde power > 50 LIMIT 5. Tipea:',r:'SELECT * FROM warriors WHERE power > 50 LIMIT 5',usa:['WHERE','LIMIT']},
  {q:'Saca MAX(level) de players. Tipea:',r:'SELECT MAX(level) FROM players',usa:['MAX']},
  {q:'Saca MIN(level) de players. Tipea:',r:'SELECT MIN(level) FROM players',usa:['MIN']},
  {q:'BOSS: Saca guild, COUNT(*) GROUP BY guild ORDER BY COUNT(*) DESC LIMIT 3. Tipea:',r:'SELECT guild, COUNT(*) FROM warriors GROUP BY guild ORDER BY COUNT(*) DESC LIMIT 3',usa:['GROUP BY','ORDER BY','LIMIT']}
 ]},
 {id:'L2',tier:'DBA',unlock:27,titulo:'DBA 1 - CTE y Window',historia:'Eres DBA: CTE y ranking. 20 pasos.',pasos:[
  {q:'Con WITH pros AS (SELECT * FROM players WHERE level > 15) SELECT * FROM pros. Tipea:',r:'WITH pros AS (SELECT * FROM players WHERE level > 15) SELECT * FROM pros',usa:['WITH']},
  {q:'Saca ROW_NUMBER() OVER (ORDER BY level DESC) AS rank. Tipea:',r:'SELECT nickname, level, ROW_NUMBER() OVER (ORDER BY level DESC) AS rank FROM players',usa:['ROW_NUMBER']},
  {q:"Saca CASE WHEN level > 15 THEN 'PRO' ELSE 'NOVATO' END. Tipea:",r:"SELECT nickname, CASE WHEN level > 15 THEN 'PRO' ELSE 'NOVATO' END AS rango FROM players",usa:['CASE']},
  {q:"Saca COALESCE(guild, 'SIN GREMIO'). Tipea:",r:"SELECT nickname, COALESCE(guild, 'SIN GREMIO') AS guild_limpio FROM players",usa:['COALESCE']},
  {q:'Saca players donde level > (SELECT AVG(level) FROM players). Tipea:',r:'SELECT * FROM players WHERE level > (SELECT AVG(level) FROM players)',usa:['SUBQUERY']},
  {q:'Saca players donde EXISTS matches. Tipea:',r:'SELECT * FROM players WHERE EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id)',usa:['EXISTS']},
  {q:'Saca UPPER(nickname) de players. Tipea:',r:'SELECT UPPER(nickname) FROM players',usa:['UPPER']},
  {q:'Saca CAST(level AS TEXT). Tipea:',r:'SELECT CAST(level AS TEXT) FROM players',usa:['CAST']},
  {q:'Saca RANK() OVER (PARTITION BY guild ORDER BY level DESC). Tipea:',r:'SELECT nickname, guild, RANK() OVER (PARTITION BY guild ORDER BY level DESC) AS rank_guild FROM players',usa:['RANK']},
  {q:'Con WITH fuertes AS (SELECT * FROM warriors WHERE power > 80) SELECT COUNT(*) FROM fuertes. Tipea:',r:'WITH fuertes AS (SELECT * FROM warriors WHERE power > 80) SELECT COUNT(*) FROM fuertes',usa:['WITH','COUNT']},
  {q:'Saca LAG(level) OVER (ORDER BY level ASC). Tipea:',r:'SELECT nickname, level, LAG(level) OVER (ORDER BY level ASC) AS anterior FROM players',usa:['LAG']},
  {q:'Saca players donde level IS NOT NULL. Tipea:',r:'SELECT * FROM players WHERE level IS NOT NULL',usa:['WHERE']},
  {q:'Saca SUM(power) OVER (PARTITION BY guild). Tipea:',r:'SELECT nickname, SUM(power) OVER (PARTITION BY guild) AS suma_guild FROM warriors',usa:['SUM','OVER']},
  {q:'Saca players donde NOT EXISTS matches - nunca jugo. Tipea:',r:'SELECT * FROM players WHERE NOT EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id)',usa:['NOT EXISTS']},
  {q:"Saca CASE WHEN power > 80 THEN 'FUERTE' ELSE 'DEBIL' END. Tipea:",r:"SELECT nickname, CASE WHEN power > 80 THEN 'FUERTE' ELSE 'DEBIL' END AS fuerza FROM warriors",usa:['CASE']},
  {q:"Con WITH nova AS (SELECT * FROM players WHERE guild = 'Nova') SELECT * FROM nova. Tipea:",r:"WITH nova AS (SELECT * FROM players WHERE guild = 'Nova') SELECT * FROM nova",usa:['WITH']},
  {q:'Saca AVG(level) OVER (PARTITION BY guild). Tipea:',r:'SELECT nickname, level, AVG(level) OVER (PARTITION BY guild) AS prom_guild FROM players',usa:['AVG','OVER']},
  {q:'Saca COALESCE(power, 0) de warriors. Tipea:',r:'SELECT COALESCE(power, 0) AS power_limpio FROM warriors',usa:['COALESCE']},
  {q:'Saca DENSE_RANK() OVER (ORDER BY power DESC). Tipea:',r:'SELECT nickname, power, DENSE_RANK() OVER (ORDER BY power DESC) AS dr FROM warriors',usa:['DENSE_RANK']},
  {q:'BOSS: Con WITH pros AS (SELECT * FROM players WHERE level > 15) SELECT guild, COUNT(*) FROM pros GROUP BY guild. Tipea:',r:'WITH pros AS (SELECT * FROM players WHERE level > 15) SELECT guild, COUNT(*) FROM pros GROUP BY guild',usa:['WITH','GROUP BY']}
 ]},
 {id:'L3',tier:'ROOT',unlock:29,titulo:'ROOT 1 - Limpia y modifica',historia:'Eres ROOT: limpia datos sucios y modifica. 20 pasos.',pasos:[
  {q:"INSERT INTO players (nickname, level) VALUES ('Nuevo', 1). Tipea:",r:"INSERT INTO players (nickname, level) VALUES ('Nuevo', 1)",usa:['INSERT']},
  {q:"UPDATE players SET level = 20 WHERE nickname = 'Nuevo'. Tipea:",r:"UPDATE players SET level = 20 WHERE nickname = 'Nuevo'",usa:['UPDATE']},
  {q:"DELETE FROM players WHERE nickname = 'Nuevo'. Tipea:",r:"DELETE FROM players WHERE nickname = 'Nuevo'",usa:['DELETE']},
  {q:'Saca players donde guild IS NULL - sucios. Tipea:',r:'SELECT * FROM players WHERE guild IS NULL',usa:['IS NULL']},
  {q:"Saca COALESCE(guild, 'SIN GREMIO') - limpia. Tipea:",r:"SELECT nickname, COALESCE(guild, 'SIN GREMIO') AS guild_limpio FROM players",usa:['COALESCE']},
  {q:"UPDATE players SET guild = 'SIN GREMIO' WHERE guild IS NULL. Tipea:",r:"UPDATE players SET guild = 'SIN GREMIO' WHERE guild IS NULL",usa:['UPDATE','IS NULL']},
  {q:'Saca COUNT(*) donde guild IS NULL. Tipea:',r:'SELECT COUNT(*) FROM players WHERE guild IS NULL',usa:['COUNT','IS NULL']},
  {q:"UPDATE warriors SET power = power + 10 WHERE guild = 'Nova'. Tipea:",r:"UPDATE warriors SET power = power + 10 WHERE guild = 'Nova'",usa:['UPDATE']},
  {q:'Saca UPPER(nickname) - limpia texto. Tipea:',r:'SELECT UPPER(nickname) FROM players',usa:['UPPER']},
  {q:'UPDATE players SET nickname = UPPER(nickname) WHERE level > 10. Tipea:',r:'UPDATE players SET nickname = UPPER(nickname) WHERE level > 10',usa:['UPDATE','UPPER']},
  {q:'DELETE FROM players WHERE level IS NULL - borra sucios. Tipea:',r:'DELETE FROM players WHERE level IS NULL',usa:['DELETE','IS NULL']},
  {q:'Saca players donde level IS NOT NULL. Tipea:',r:'SELECT * FROM players WHERE level IS NOT NULL',usa:['IS NOT NULL']},
  {q:"INSERT INTO warriors (nickname, power) VALUES ('Boss', 999). Tipea:",r:"INSERT INTO warriors (nickname, power) VALUES ('Boss', 999)",usa:['INSERT']},
  {q:'Saca TRIM(nickname) - quita espacios. Tipea:',r:'SELECT TRIM(nickname) FROM players',usa:['TRIM']},
  {q:"UPDATE players SET guild = COALESCE(guild, 'SIN GREMIO') WHERE guild IS NULL. Tipea:",r:"UPDATE players SET guild = COALESCE(guild, 'SIN GREMIO') WHERE guild IS NULL",usa:['UPDATE','COALESCE']},
  {q:'Saca DISTINCT guild - quita duplicados sucios. Tipea:',r:'SELECT DISTINCT guild FROM players',usa:['DISTINCT']},
  {q:'Saca COUNT(*) vs COUNT(guild) - NULLs. Tipea:',r:'SELECT COUNT(guild), COUNT(*) FROM players',usa:['COUNT']},
  {q:"INSERT INTO players (nickname, level, guild) VALUES ('Limpio', 5, 'Nova'). Tipea:",r:"INSERT INTO players (nickname, level, guild) VALUES ('Limpio', 5, 'Nova')",usa:['INSERT']},
  {q:"Saca nickname, COALESCE(guild, 'SIN GREMIO') donde level IS NOT NULL. Tipea:",r:"SELECT nickname, COALESCE(guild, 'SIN GREMIO') AS guild_limpio FROM players WHERE level IS NOT NULL",usa:['COALESCE','WHERE']},
  {q:"BOSS FINAL: UPDATE players SET guild = 'SIN GREMIO' WHERE guild IS NULL. Tipea:",r:"UPDATE players SET guild = 'SIN GREMIO' WHERE guild IS NULL",usa:['UPDATE','IS NULL']}
 ]}
  ];
var misionPaso = 0, misionScore = 0;

// Muestra estado de misiones
function mostrarMisionBox(){
  var mb = el('misionBox');
  if(!mb) return;
  mb.style.display = 'block';
  var total = MISIONES.length;
  var cuenta = '📜 ' + misionesHechas.length + '/' + total + ' · 🤖 IA ' + misionesHechasIA.length + '/' + total;
  if(nivelesCompletados < 10){
    mb.innerHTML = '🎯 MISIONES 🔒 - Se desbloquean en Nivel 10. Llevas ' + nivelesCompletados + '/10 niveles. ' + cuenta;
  } else if(nivelesCompletados < 15){
    mb.innerHTML = '🎯 MISIONES - RECLUTA DESBLOQUEADO ✅ - GREMIO en Nivel 15 - ' + cuenta;
  } else if(nivelesCompletados < 18){
    mb.innerHTML = '🎯 MISIONES - RECLUTA + GREMIO DESBLOQUEADOS ✅ - JEFE FINAL en Nivel 18 - ' + cuenta;
  } else if(nivelesCompletados < 19){
    mb.innerHTML = '🎯 MISIONES - JEFE FINAL DESBLOQUEADO ✅ - LEGEND en Nivel 19 - ' + cuenta;
  } else if(nivelesCompletados < 27){
    mb.innerHTML = '🎯 MISIONES - LEGEND DESBLOQUEADO ✅ - DBA en Nivel 27 - ' + cuenta;
  } else if(nivelesCompletados < 29){
    mb.innerHTML = '🎯 MISIONES - DBA DESBLOQUEADO ✅ - ROOT en Nivel 29 - ' + cuenta;
  } else {
    mb.innerHTML = '🎯 MISIONES - TODO DESBLOQUEADO 🔥 - ' + cuenta;
  }
}
// Pantalla de misiones: dos listas independientes, clasicas e IA
function abrirMisiones(tab){
  if(examenActivo || misionActiva || diariaActiva) return alert('Termina lo que estas haciendo primero.');
  window._misionTab = tab === 'ia' ? 'ia' : 'clasica';
  var esIA = window._misionTab === 'ia';
  var hechas = esIA ? misionesHechasIA : misionesHechas;
  var html = '<div style="text-align:left;line-height:1.8">';
  html += '<div style="display:flex;gap:8px;margin:8px 0">' +
    '<button class="btn" style="flex:1;' + (!esIA ? 'background:#ffe600;color:#000' : '') + '" onclick="abrirMisiones(\'clasica\')">📜 CLÁSICAS ' + misionesHechas.length + '/' + MISIONES.length + '</button>' +
    '<button class="btn" style="flex:1;' + (esIA ? 'background:#00e5ff;color:#000' : '') + '" onclick="abrirMisiones(\'ia\')">🤖 IA ' + misionesHechasIA.length + '/' + MISIONES.length + '</button></div>';
  if(esIA) html += '<div style="color:#00e5ff;font-size:12px">🤖 IA: sin pista, sin bloques, puro tipeo. Retos del nivel de la misión para arriba.</div>';
  else if(misionesHechasIA.length === MISIONES.length && misionesHechas.length < MISIONES.length)
    html += '<div style="color:#ffe600;font-size:12px">✅ Ya hiciste todas las IA, pero te faltan las clásicas: ' + misionesHechas.length + '/' + MISIONES.length + '</div>';
  MISIONES.forEach(function(m,i){
    var desbloq = nivelesCompletados >= m.unlock;
    var hecha = hechas.includes(m.id);
    html += '<div style="border:1px solid ' + (hecha ? '#00ff9d' : desbloq ? '#ffe600' : '#333') + ';padding:10px;margin:8px 0;background:#000"><b>' + (hecha ? '✅ ' : desbloq ? '▶ ' : '🔒 ') + m.titulo + ' - 20 PASOS</b><br><span style="color:#ccc;font-size:12px">' + m.historia + '</span><br><button class="btnMision" ' + (desbloq ? 'onclick="iniciarMision(' + i + ',' + esIA + ')"' : 'disabled') + '>' + (hecha ? 'REPETIR' : 'JUGAR') + ' - ' + (desbloq ? 'DESBLOQUEADO' : 'NIVEL ' + m.unlock) + '</button></div>';
  });
  html += '<button class="btn" onclick="siguiente()">VOLVER A NIVELES</button></div>';
  el('tema').textContent = '🎯 MISIONES ' + (esIA ? '🤖 IA' : '📜 CLÁSICAS') + ' - ' + hechas.length + '/' + MISIONES.length;
  el('pregunta').innerHTML = esIA
    ? 'Misiones IA: 20 retos generados, sin pista y a puro tipeo. Progreso aparte de las clásicas.'
    : 'Elige tu mision. Son casos de vida real, tipo entrevista, pero con skin de juego. Cada una tiene 20 pasos.';
  el('opciones').innerHTML = html;
  el('msg').textContent = '';
}
// Muestra paso actual mision
function mostrarPasoMision(){
  var m = MISIONES[misionIdx];
  var paso = window._misionEsIA ? window._misionPasosIA[misionPaso] : m.pasos[misionPaso];
  el('tema').textContent = (window._misionEsIA ? '🤖 MISION IA ' : '🎯 MISION ') + m.tier + ' - ' + m.titulo + ' - PASO ' + (misionPaso+1) + '/20 - Aciertos: ' + misionScore;
  el('pregunta').innerHTML = m.historia + '<br><br><b>PASO ' + (misionPaso+1) + '/20:</b><br>' + campoDialecto(paso.q);
  el('esquemaBox').style.display = 'block';
  if(el('pythonBox')) el('pythonBox').style.display = 'none';
  // IA: sin pista. Clasica: pista segun tier, como ya estaba
  el('btnPista').disabled = !!window._misionEsIA;
  el('btnPista').textContent = window._misionEsIA ? '🚫 SIN PISTA EN IA' : '💡 VER PISTA';
  el('ayuda').textContent = window._misionEsIA ? '' : (paso.h || '');
  resp = campoDialecto(paso.r);
  respReal = campoDialecto(paso.r);
  modo = 'type';
  window._lastOpts = null;
  renderOpciones(false);
  el('msg').innerHTML = '';
}
// Inicia mision seleccionada, clasica o IA
function iniciarMision(i, esIA){
  var m = MISIONES[i];
  if(nivelesCompletados < m.unlock)
    return alert('🔒 Necesitas Nivel ' + m.unlock + '. Llevas ' + nivelesCompletados + '.');
  window._misionEsIA = !!esIA;
  if(window._misionEsIA){
    // IA mas dura: retos solo de niveles del unlock para arriba, pura practica
    var desde = Math.max(0, m.unlock - 3);
    var pool = ORDEN_NIVELES.slice(desde).filter(function(k){ return nivelesHechos.includes(k); });
    if(!pool.length) pool = getHechos();
    var pasos = [], intentos = 0;
    while(pasos.length < 20 && intentos < 200){
      intentos++;
      var nn = pool[Math.floor(Math.random() * pool.length)];
      var g = gen(nn, 10 + Math.floor(Math.random() * 40));
      if(g && g.modo === 'type' && g.resp) pasos.push({q:g.q, r:g.resp});
    }
    if(pasos.length < 20) return alert('🤖 No se pudieron generar los retos IA. Prueba la clásica.');
    window._misionPasosIA = pasos;
  }
  misionActiva = true;
  misionIdx = i;
  misionActual = m;
  misionPaso = 0;
  misionScore = 0;
  respondido = false;
  mostrarPasoMision();
}
// Revisa respuesta de mision
function checarMision(val){
  if(respondido) return;
  var ok = normJoin(val || '') === normJoin(respReal);
  respondido = true;
  if(ok){
    misionScore++;
    el('msg').innerHTML = '<span class="good">✅ PASO ' + (misionPaso+1) + '/20 BIEN! Aciertos: ' + misionScore + '/20</span>';
    sonidoGamer('mario');
    setTimeout(function(){ if(respondido) intentarSiguiente(); }, 900);
  } else {
    el('msg').innerHTML = '<span class="bad">❌ NO JALO en paso ' + (misionPaso+1) + ' - Correcta era:<br><code>' + String(respReal).replace(/</g,'&lt;') + '</code></span>';
    sonidoGamer('mal');
  }
  actualizarPythonBox();
}
// Avanza paso de mision
function siguientePasoMision(){
  if(!misionActiva) return;
  misionPaso++;
  respondido = false;
  if(misionPaso >= 20){
    misionActiva = false;
    var m = MISIONES[misionIdx];
    if(misionScore >= 15){
      xp += window._misionEsIA ? 40 : 30;
      racha++;
      var lista = window._misionEsIA ? misionesHechasIA : misionesHechas;
      if(!lista.includes(m.id)) lista.push(m.id);
      el('msg').innerHTML = '<span class="good">✅ MISION ' + (window._misionEsIA ? 'IA ' : '') + 'COMPLETADA! ' + misionScore + '/20 - +' + (window._misionEsIA ? 40 : 30) + ' XP - ' + m.titulo + '</span>';
      sonidoGamer('mario');
    } else {
      racha = 0;
      el('msg').innerHTML = '<span class="bad">❌ MISION NO PASADA - Sacaste ' + misionScore + '/20, necesitas 15/20. Intenta de nuevo.</span>';
      sonidoGamer('mal');
    }
    el('btnPista').disabled = false;
    el('btnPista').textContent = '💡 VER PISTA';
    guardar();
    return;
  }
  mostrarPasoMision();
}
// Arma prestigio como proyecto
function construirPrestigioDinamico(){
  var bloque = getHechos().slice(-5), pasos = [];
  var historias = [
    'AUDITORÍA DEL SERVIDOR - El jefe quiere el reporte completo de la base.',
    'TORNEO OFICIAL - Eres el admin y tienes que dejar todo listo.',
    'LIMPIEZA DE CUENTAS - Hay datos sucios y te toca ordenarlos.',
    'REPORTE PARA DIRECCIÓN - Quieren números claros, sin errores.'
  ];
  var historia = historias[(stats.examenesPrestigio || 0) % historias.length];
  var PROYECTO = {
    intro:[
      {q:'Paso base: ve todos los players para conocer tu base.', r:'SELECT * FROM players'},
      {q:'Ahora solo nickname y level de todos.', r:'SELECT nickname, level FROM players'},
      {q:'Y lo mismo pero de warriors.', r:'SELECT nickname, level FROM warriors'}],
    distinct:[
      {q:'En el reporte no quieren repetidos: ¿qué guild_id hay en players?', r:'SELECT DISTINCT guild_id FROM players'},
      {q:'¿Qué niveles hay entre los warriors, sin repetir?', r:'SELECT DISTINCT level FROM warriors'},
      {q:'¿Qué guilds aparecen en assassins, sin repetir?', r:'SELECT DISTINCT guild_id FROM assassins'}],
    where:[
      {q:'Filtra el reporte: solo players de nivel mayor a 10.', r:'SELECT * FROM players WHERE level > 10'},
      {q:'Solo los del guild 1.', r:'SELECT * FROM players WHERE guild_id = 1'},
      {q:'Solo warriors con power mayor a 80.', r:'SELECT * FROM warriors WHERE power > 80'}],
    combo:[
      {q:'Junta reglas: guild 1 Y nivel mayor o igual a 15.', r:'SELECT * FROM players WHERE guild_id = 1 AND level >= 15'},
      {q:'Guild 1 O guild 2, los dos entran al reporte.', r:'SELECT * FROM players WHERE guild_id = 1 OR guild_id = 2'},
      {q:'Los que NO son del guild 1.', r:'SELECT * FROM players WHERE NOT guild_id = 1'}],
    paren:[
      {q:'Con paréntesis: guild 1 con nivel 15 o más, O todo el guild 2.', r:'SELECT * FROM players WHERE (guild_id = 1 AND level >= 15) OR guild_id = 2'},
      {q:'Guild 2 o 3, pero solo nivel mayor a 10.', r:'SELECT * FROM players WHERE (guild_id = 2 OR guild_id = 3) AND level > 10'},
      {q:'Warriors del guild 1 con power mayor a 80, O nivel 20 o más.', r:'SELECT * FROM warriors WHERE (guild_id = 1 AND power > 80) OR level >= 20'}],
    in:[
      {q:'Simplifica con IN: players de los guilds 1 y 3.', r:'SELECT * FROM players WHERE guild_id IN (1, 3)'},
      {q:'Los que NO están en los guilds 1 y 2.', r:'SELECT * FROM players WHERE guild_id NOT IN (1, 2)'},
      {q:'Warriors de nivel 10, 15 o 20 usando IN.', r:'SELECT * FROM warriors WHERE level IN (10, 15, 20)'}],
    between:[
      {q:'Rango del reporte: nivel entre 10 y 20.', r:'SELECT * FROM players WHERE level BETWEEN 10 AND 20'},
      {q:'Los de fuera de ese rango, con NOT BETWEEN.', r:'SELECT * FROM players WHERE level NOT BETWEEN 10 AND 20'},
      {q:'Warriors con power entre 40 y 110.', r:'SELECT * FROM warriors WHERE power BETWEEN 40 AND 110'}],
    like:[
      {q:'Busca por nombre: players que empiezan con A.', r:"SELECT * FROM players WHERE nickname LIKE 'A%'"},
      {q:'Los que terminan con a.', r:"SELECT * FROM players WHERE nickname LIKE '%a'"},
      {q:'Los que traen la letra u en medio.', r:"SELECT * FROM players WHERE nickname LIKE '%u%'"}],
    alias:[
      {q:'El reporte va bonito: nickname como nombre.', r:'SELECT nickname AS nombre FROM players'},
      {q:'Nickname como jugador y level como nivel.', r:'SELECT nickname AS jugador, level AS nivel FROM players'},
      {q:'Warriors: nickname como guerrero, power como poder.', r:'SELECT nickname AS guerrero, power AS poder FROM warriors'}],
   math:[
  {q:'Saca <b>nickname y level * 2</b> de players. Tipea:', r:'SELECT nickname, level * 2 FROM players'},
  {q:'Saca <b>nickname y level + 5</b> de players. Tipea:', r:'SELECT nickname, level + 5 FROM players'},
  {q:'Saca <b>nickname y power - 10</b> de warriors. Tipea:', r:'SELECT nickname, power - 10 FROM warriors'}],
    round:[
      {q:'Redondea el promedio de nivel a 2 decimales.', r:'SELECT ROUND(AVG(level), 2) FROM players'},
      {q:'Redondea el promedio de power sin decimales.', r:'SELECT ROUND(AVG(power)) FROM warriors'},
      {q:'La mitad del nivel, redondeada a 1 decimal.', r:'SELECT nickname, ROUND(level / 2.0, 1) FROM players'}],
    fechas:[
      {q:'Players registrados desde 2024.', r:"SELECT * FROM players WHERE created_at >= '2024-01-01'"},
      {q:'Solo el año de registro de cada player, con strftime.', r:"SELECT nickname, strftime('%Y', created_at) FROM players"},
      {q:'Matches de 2024 en adelante.', r:"SELECT * FROM matches WHERE fecha >= '2024-01-01'"}],
    orderby:[
      {q:'Ordena el reporte: nivel de mayor a menor.', r:'SELECT * FROM players ORDER BY level DESC'},
      {q:'Top 5 players por nivel.', r:'SELECT * FROM players ORDER BY level DESC LIMIT 5'},
      {q:'Warriors por power ascendente, top 3.', r:'SELECT * FROM warriors ORDER BY power ASC LIMIT 3'}],
    agregados:[
      {q:'Cuenta cuántos players hay en total.', r:'SELECT COUNT(*) FROM players'},
      {q:'Suma todo el power de los warriors.', r:'SELECT SUM(power) FROM warriors'},
      {q:'Promedio de nivel de los players.', r:'SELECT AVG(level) FROM players'}],
    groupby:[
      {q:'Agrupa: cuántos players por guild.', r:'SELECT guild_id, COUNT(*) FROM players GROUP BY guild_id'},
      {q:'Promedio de nivel por guild.', r:'SELECT guild_id, AVG(level) FROM players GROUP BY guild_id'},
      {q:'Warriors por guild, con su power total.', r:'SELECT guild_id, SUM(power) FROM warriors GROUP BY guild_id'}],
    having:[
      {q:'Solo guilds con más de 1 player.', r:'SELECT guild_id, COUNT(*) FROM players GROUP BY guild_id HAVING COUNT(*) > 1'},
      {q:'Guilds con promedio de nivel mayor a 10.', r:'SELECT guild_id, AVG(level) FROM players GROUP BY guild_id HAVING AVG(level) > 10'},
      {q:'Guilds de warriors con power total mayor a 100.', r:'SELECT guild_id, SUM(power) FROM warriors GROUP BY guild_id HAVING SUM(power) > 100'}],
    texto:[
      {q:'Nombres en mayúsculas para el reporte.', r:'SELECT UPPER(nickname) FROM players'},
      {q:'Nombres en minúsculas.', r:'SELECT LOWER(nickname) FROM players'},
      {q:'Largo de cada nickname.', r:'SELECT nickname, LENGTH(nickname) FROM players'}],
    case:[
      {q:'Etiqueta: nivel 15 o más es PRO, si no NOVATO.', r:"SELECT nickname, CASE WHEN level >= 15 THEN 'PRO' ELSE 'NOVATO' END FROM players"},
      {q:'Warriors: power 80 o más es FUERTE, si no DEBIL.', r:"SELECT nickname, CASE WHEN power >= 80 THEN 'FUERTE' ELSE 'DEBIL' END FROM warriors"},
      {q:'Tres rangos: 20+ LEYENDA, 10+ PRO, si no NOVATO.', r:"SELECT nickname, CASE WHEN level >= 20 THEN 'LEYENDA' WHEN level >= 10 THEN 'PRO' ELSE 'NOVATO' END FROM players"}],
    cast:[
      {q:'Los players sin guild, guild_id en NULL.', r:'SELECT * FROM players WHERE guild_id IS NULL'},
      {q:'Los que sí tienen guild.', r:'SELECT * FROM players WHERE guild_id IS NOT NULL'},
      {q:'Nivel como texto con CAST.', r:'SELECT nickname, CAST(level AS TEXT) FROM players'}],
    joins:[
      {q:'Junta players con su guild: nickname y nombre del guild.', r:'SELECT players.nickname, guilds.name FROM players JOIN guilds ON players.guild_id = guilds.id'},
      {q:'Warriors con nombre de su guild.', r:'SELECT warriors.nickname, guilds.name FROM warriors JOIN guilds ON warriors.guild_id = guilds.id'},
      {q:'Players con sus matches: nickname y score.', r:'SELECT players.nickname, matches.score FROM players JOIN matches ON players.id = matches.player_id'}],
    autojoin:[
      {q:'Cada player con su referido.', r:'SELECT a.nickname, b.nickname FROM players a JOIN players b ON a.referido_id = b.id'},
      {q:'Assassins con su mentor.', r:'SELECT a.nickname, b.nickname FROM assassins a JOIN assassins b ON a.mentor_id = b.id'},
      {q:'Players que refirieron a alguien de su mismo guild.', r:'SELECT a.nickname, b.nickname FROM players a JOIN players b ON a.referido_id = b.id WHERE a.guild_id = b.guild_id'}],
    union:[
      {q:'Junta champions y gods en una lista de nicknames.', r:'SELECT nickname FROM champions UNION SELECT nickname FROM gods'},
      {q:'Players y warriors, nickname y level, sin repetidos.', r:'SELECT nickname, level FROM players UNION SELECT nickname, level FROM warriors'},
      {q:'Champions y gods con UNION ALL, con repetidos.', r:'SELECT nickname FROM champions UNION ALL SELECT nickname FROM gods'}],
    subquery:[
      {q:'Players arriba del promedio de nivel, con subquery.', r:'SELECT * FROM players WHERE level > (SELECT AVG(level) FROM players)'},
      {q:'El player de nivel máximo, con subquery.', r:'SELECT * FROM players WHERE level = (SELECT MAX(level) FROM players)'},
      {q:'Guilds que sí tienen players, con EXISTS.', r:'SELECT * FROM guilds WHERE EXISTS (SELECT 1 FROM players WHERE players.guild_id = guilds.id)'}],
    cte:[
      {q:'CTE de pros: nivel 15 o más, y luego velos.', r:'WITH pros AS (SELECT * FROM players WHERE level >= 15) SELECT * FROM pros'},
      {q:'CTE por guild y luego filtra los de más de 1.', r:'WITH conteo AS (SELECT guild_id, COUNT(*) AS total FROM players GROUP BY guild_id) SELECT * FROM conteo WHERE total > 1'},
      {q:'CTE de warriors fuertes, power 80 o más.', r:'WITH fuertes AS (SELECT * FROM warriors WHERE power >= 80) SELECT * FROM fuertes'}],
    window:[
      {q:'Ranking de players por nivel con ROW_NUMBER.', r:'SELECT nickname, level, ROW_NUMBER() OVER (ORDER BY level DESC) FROM players'},
      {q:'Ranking dentro de cada guild.', r:'SELECT nickname, guild_id, ROW_NUMBER() OVER (PARTITION BY guild_id ORDER BY level DESC) FROM players'},
      {q:'Warriors rankeados por power.', r:'SELECT nickname, power, ROW_NUMBER() OVER (ORDER BY power DESC) FROM warriors'}],
    insert:[
      {q:'Registra un player nuevo: Rex, nivel 1, guild 1.', r:"INSERT INTO players (nickname, level, guild_id) VALUES ('Rex', 1, 1)"},
      {q:'Registra un warrior: Luna, nivel 5, power 50, guild 2.', r:"INSERT INTO warriors (nickname, level, power, guild_id) VALUES ('Luna', 5, 50, 2)"},
      {q:'Crea el guild Nova.', r:"INSERT INTO guilds (name) VALUES ('Nova')"}],
    update:[
      {q:'Sube a nivel 20 al player con id 1.', r:'UPDATE players SET level = 20 WHERE id = 1'},
      {q:'Todos los del guild 1 suben 1 nivel.', r:'UPDATE players SET level = level + 1 WHERE guild_id = 1'},
      {q:'Warrior id 2, power a 100.', r:'UPDATE warriors SET power = 100 WHERE id = 2'}],
    delete:[
      {q:'Borra al player con id 99.', r:'DELETE FROM players WHERE id = 99'},
      {q:'Borra players de nivel menor a 2.', r:'DELETE FROM players WHERE level < 2'},
      {q:'Borra warriors sin guild.', r:'DELETE FROM warriors WHERE guild_id IS NULL'}],
    sucios:[
      {q:'Nombres sin espacios sobrantes con TRIM.', r:'SELECT TRIM(nickname) FROM players'},
      {q:'Guild en NULL mostrado como 0 con COALESCE.', r:'SELECT nickname, COALESCE(guild_id, 0) FROM players'},
      {q:'Nicknames únicos en mayúsculas y sin espacios.', r:'SELECT DISTINCT UPPER(TRIM(nickname)) FROM players'}],
    proyecto:[
      {q:'Reporte final: top 5 por nivel con su guild.', r:'SELECT players.nickname, players.level, guilds.name FROM players JOIN guilds ON players.guild_id = guilds.id ORDER BY players.level DESC LIMIT 5'},
      {q:'Cuántos por guild, solo guilds con más de 1, ordenado.', r:'SELECT guild_id, COUNT(*) AS total FROM players GROUP BY guild_id HAVING COUNT(*) > 1 ORDER BY total DESC'},
      {q:'Pros arriba del promedio, ordenados por nivel.', r:'SELECT * FROM players WHERE level > (SELECT AVG(level) FROM players) ORDER BY level DESC'}]
  };
  bloque.forEach(function(nivel){
    var pasosNivel = PROYECTO[nivel];
    if(!pasosNivel){
      var practica = (PASOS_POR_NIVEL[nivel] || []).filter(function(p){
        return p.q.indexOf('TEORÍA') === -1 && p.q.indexOf('TEORIA') === -1;
      });
      pasosNivel = practica.slice(0,3);
    }
    pasosNivel.forEach(function(p){
      pasos.push({ q: '[' + NIV_TIT[nivel] + '] ' + p.q, r: p.r });
    });
  });
  for(var i = 0; pasos.length < 15 && pasos.length; i++)
    pasos.push({ q: 'REPASO DEL PROYECTO - ' + pasos[i % pasos.length].q, r: pasos[i % pasos.length].r });
  PRESTIGIO_DINAMICO = pasos.slice(0,15).map(function(p, idx){
    p.q = (idx === 0 ? '🔥 ' + historia + '<br><br>' : '') + 'PASO ' + (idx+1) + '/15 - ' + p.q;
    return p;
  });
  return PRESTIGIO_DINAMICO;
}
var PRESTIGIO_DINAMICO = [];
// ===== DIARIA IA: elegir clasica o IA =====
window._diariaIA = false;
window._diariaElegida = false;
window._iaPaso = 0;
window._iaParcial = false;
window._diariaIAInicio = 0;
function elegirDiaria(esIA){
  window._diariaIA = esIA;
  window._diariaElegida = true;
  iniciarDiaria(false);
}
// Salida de emergencia: abandona examen, mision o diaria a medias
function abandonarTodo(){
  if(!examenActivo && !misionActiva && !diariaActiva) return;
  if(!confirm('¿Abandonar lo que estás haciendo? No pierdes XP ni progreso, nomás se cancela.')) return;
  examenActivo = false;
  misionActiva = false;
  diariaActiva = false;
  window._diariaElegida = false;
  window._diariaIA = false;
  window._iaPaso = 0;
  window._examenTerminado = false;
  window._diariaTerminada = false;
  el('btnExamen').textContent = '📝 INICIAR EXAMEN';
  el('btnDiaria').textContent = '📅 MISIÓN DIARIA';
  el('btnPista').disabled = false;
  el('btnPista').textContent = '💡 VER PISTA';
  siguiente();
}
// Inyecta un error conocido a una consulta correcta. Regresa null si no se pudo.
function mutarConsulta(sql){
  var mutaciones = [
    {re:/\bDISTINCT\s+/i, con:'', parte:'Falta DISTINCT, trae repetidos'},
    {re:/>=/, con:'>', parte:'El comparador está mal, era >='},
    {re:/<=/, con:'<', parte:'El comparador está mal, era <='},
    {re:/\bAND\b/i, con:'OR', parte:'Dice OR y era AND'},
    {re:/\bDESC\b/i, con:'ASC', parte:'El orden está al revés, era DESC'},
    {re:/::numeric/i, con:'', parte:'Falta ::numeric, en Postgres truena'},
    {re:/\bILIKE\b/i, con:'LIKE', parte:'Dice LIKE y era ILIKE'},
    {re:/\bHAVING\b/i, con:'WHERE', parte:'Dice WHERE y era HAVING'},
    {re:/\bNOT\s+IN\b/i, con:'IN', parte:'Dice IN y era NOT IN'},
    {re:/\bIN\s*\(/i, con:'NOT IN (', parte:'Dice NOT IN y era IN'},
    {re:/\bNOT\s+BETWEEN\b/i, con:'BETWEEN', parte:'Dice BETWEEN y era NOT BETWEEN'},
    {re:/\bBETWEEN\b/i, con:'NOT BETWEEN', parte:'Dice NOT BETWEEN y era BETWEEN'},
    {re:/\/\s*(\d+)\.0\b/, con:'/ $1', parte:'Divide entre entero, pierde los decimales'},
    {re:/\bguild_id\b/i, con:'guild', parte:'La columna está mal, era guild_id'},
    {re:/\bCOUNT\(\*\)/i, con:'COUNT(nickname)', parte:'Cuenta nickname y era COUNT(*)'}
  ];
  var posibles = mutaciones.filter(function(m){ return m.re.test(sql); });
  if(!posibles.length) return null;
  var m = posibles[Math.floor(Math.random() * posibles.length)];
  var mala = sql.replace(m.re, m.con);
  if(mala === sql) return null;
  var bancoPartes = ['Falta DISTINCT, trae repetidos','El comparador está mal, era >=','Dice OR y era AND','El orden está al revés, era DESC','Falta ::numeric, en Postgres truena','Dice LIKE y era ILIKE','Dice WHERE y era HAVING','Dice NOT IN y era IN','Divide entre entero, pierde los decimales','La columna está mal, era guild_id','La tabla está mal','Falta el WHERE'];
  var distractores = bancoPartes.filter(function(p){ return p !== m.parte; });
  for(var i = distractores.length - 1; i > 0; i--){
    var j = Math.floor(Math.random() * (i + 1));
    var t = distractores[i]; distractores[i] = distractores[j]; distractores[j] = t;
  }
  var opciones = distractores.slice(0,3).concat([m.parte]);
  for(var a = opciones.length - 1; a > 0; a--){
    var b = Math.floor(Math.random() * (a + 1));
    var t2 = opciones[a]; opciones[a] = opciones[b]; opciones[b] = t2;
  }
  return { consulta:mala, parte:m.parte, opcionesParte:opciones };
}
// Arma diaria mini proyecto o diaria IA auditora
function construirDiaria(){
  // DIARIA IA: audita lo que la IA te entregó, 5 con error y 2 buenas
  if(window._diariaIA){
    var hechosIA = (nivelesHechos || []).filter(function(k){ return ORDEN_NIVELES.indexOf(k) !== -1; });
    if(!hechosIA.length) hechosIA = ['intro'];
    var malas = [], buenas = [], vistos = {}, intentos = 0;
    while((malas.length < 5 || buenas.length < 2) && intentos < 200){
      intentos++;
      var nn = hechosIA[Math.floor(Math.random() * hechosIA.length)];
      var g = genSinBaraja(nn);
      if(!g || g.modo !== 'type' || !g.resp) continue;
      var clave = normJoin(g.resp);
      if(vistos[clave]) continue;
      vistos[clave] = true;
      var mut = mutarConsulta(g.resp);
      if(mut && malas.length < 5){
        malas.push({q:g.q, consulta:mut.consulta, estaBien:false, parte:mut.parte, opcionesParte:mut.opcionesParte, r:g.resp, h:g.h || ''});
      } else if(buenas.length < 2){
        buenas.push({q:g.q, consulta:g.resp, estaBien:true, parte:'', opcionesParte:[], r:g.resp, h:g.h || ''});
      }
    }
    // Respaldo si gen no junto suficientes: consultas seguras
    var respaldo = [
      'SELECT DISTINCT guild_id FROM players;',
      'SELECT * FROM players WHERE guild_id = 1 AND level >= 15;',
      'SELECT nickname, level FROM players ORDER BY level DESC;',
      'SELECT guild_id, COUNT(*) FROM players GROUP BY guild_id HAVING COUNT(*) > 1;',
      'SELECT * FROM players WHERE level BETWEEN 10 AND 20;',
      'SELECT * FROM players WHERE guild_id IN (1, 3);',
      'SELECT nickname, level + 5 AS nivel_bono FROM players;'
    ];
    var ri = 0;
    while((malas.length < 5 || buenas.length < 2) && ri < respaldo.length){
      var sqlR = respaldo[ri++];
      if(vistos[normJoin(sqlR)]) continue;
      vistos[normJoin(sqlR)] = true;
      var mutR = mutarConsulta(sqlR);
      if(mutR && malas.length < 5) malas.push({q:'Revisa esta consulta de la IA.', consulta:mutR.consulta, estaBien:false, parte:mutR.parte, opcionesParte:mutR.opcionesParte, r:sqlR, h:''});
      else if(buenas.length < 2) buenas.push({q:'Revisa esta consulta de la IA.', consulta:sqlR, estaBien:true, parte:'', opcionesParte:[], r:sqlR, h:''});
    }
    var retos = malas.concat(buenas);
    for(var x = retos.length - 1; x > 0; x--){
      var y = Math.floor(Math.random() * (x + 1));
      var tt = retos[x]; retos[x] = retos[y]; retos[y] = tt;
    }
    return retos.slice(0,7);
  }
  var hechos = getHechos(), d = new Date();
  var seedDia = d.getDate() + d.getMonth()*31 + d.getFullYear()*372;
  function randSemilla(s){ return function(){ s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
  var rand = randSemilla(seedDia + (diariaEsReRoll ? diariaReRolls * 131 : 0));
  var pool = [0,1,2,3,4,5];
  for(var i = pool.length - 1; i > 0; i--){
    var j = Math.floor(rand() * (i + 1));
    var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
  }
  var escenariosHoy = pool.slice(0,3);
  var escenario = escenariosHoy[diariaEsReRoll ? diariaReRolls : 0];
  var seed = seedDia + escenario * 17 + (diariaEsReRoll ? diariaReRolls * 7 : 0);
  var paresSeguros = [[1,10,'A'],[1,15,'L'],[1,20,'N'],[2,10,'Z'],[2,12,'Z'],[3,5,'K'],[3,8,'K']];
  var par = paresSeguros[seed % paresSeguros.length];
  var guild = par[0], minNivel = par[1], letra = par[2];
  function tiene(n){ return hechos.includes(n); }
  var esPg = DIALECTO === 'postgres';
  var historias = [
    {nombre:'TORNEO', ver:'Eres el admin del torneo. Primero ve todos los jugadores.'},
    {nombre:'AUDITORÍA', ver:'El jefe quiere auditar la base. Primero ve todos los jugadores.'},
    {nombre:'CAZA DE INACTIVOS', ver:'Hay que limpiar cuentas viejas. Primero ve todos los jugadores.'},
    {nombre:'RECLUTAMIENTO', ver:'Tu guild busca gente nueva. Primero ve todos los jugadores.'},
    {nombre:'EVENTO DE GUILD', ver:'Se viene el evento del servidor. Primero ve todos los jugadores.'},
    {nombre:'REPORTE PARA EL JEFE', ver:'El jefe pidió un reporte urgente. Primero ve todos los jugadores.'}
  ];
  var h = historias[escenario];
  var pasosNivel = {
    distinct: {q:'En players, ¿qué guild_id hay? Sin repetidos.', r:'SELECT DISTINCT guild_id FROM players;'},
    where: {q:'Filtra los del guild ' + guild + '.', r:'SELECT * FROM players WHERE guild_id = ' + guild + ';'},
    combo: {q:'Junta las dos reglas: guild ' + guild + ' Y nivel mayor o igual a ' + minNivel + '.', r:'SELECT * FROM players WHERE guild_id = ' + guild + ' AND level >= ' + minNivel + ';'},
    paren: {q:'Trae a los del guild 1 con nivel 15 o más, O a los del guild 2. Usa paréntesis.', r:'SELECT * FROM players WHERE (guild_id = 1 AND level >= 15) OR guild_id = 2;'},
    in: {q:'Trae a los de los guilds 1 y 3 usando IN.', r:'SELECT * FROM players WHERE guild_id IN (1, 3);'},
    between: {q:'Trae a los de nivel entre 10 y 20 usando BETWEEN.', r:'SELECT * FROM players WHERE level BETWEEN 10 AND 20;'},
    like: esPg
      ? {q:'Busca a los del guild ' + guild + ' cuyo nickname empieza con ' + letra.toLowerCase() + ' sin importar mayúsculas, con ILIKE.', r:"SELECT * FROM players WHERE guild_id = " + guild + " AND nickname ILIKE '" + letra.toLowerCase() + "%';"}
      : {q:'Busca a los del guild ' + guild + ' cuyo nickname empieza con ' + letra + '.', r:"SELECT * FROM players WHERE guild_id = " + guild + " AND nickname LIKE '" + letra + "%';"},
    alias: {q:'Muestra nickname como jugador y level como nivel, para el cartel.', r:'SELECT nickname AS jugador, level AS nivel FROM players;'},
    math: {q:'Muestra nickname y el nivel con bono: level + 5 como nivel_bono.', r:'SELECT nickname, level + 5 AS nivel_bono FROM players;'},
    round: {q:'Muestra nickname y ROUND(level * 1.5) como poder.', r:'SELECT nickname, ROUND(level * 1.5) AS poder FROM players;'},
    fechas: esPg
      ? {q:'Trae a los creados en 2024 con EXTRACT(YEAR FROM created_at) = 2024.', r:'SELECT * FROM players WHERE EXTRACT(YEAR FROM created_at) = 2024;'}
      : {q:"Trae a los creados en 2024 con strftime('%Y', created_at) = '2024'.", r:"SELECT * FROM players WHERE strftime('%Y', created_at) = '2024';"},
    orderby: {q:'Ordena el guild ' + guild + ' de mayor a menor nivel.', r:'SELECT * FROM players WHERE guild_id = ' + guild + ' ORDER BY level DESC;'},
    agregados: {q:'¿Cuántos jugadores tiene el guild ' + guild + '?', r:'SELECT COUNT(*) FROM players WHERE guild_id = ' + guild + ';'},
    groupby: {q:'Cuenta cuántos jugadores hay por guild.', r:'SELECT guild_id, COUNT(*) FROM players GROUP BY guild_id;'},
    having: {q:'Guilds con más de 1 jugador: GROUP BY guild_id HAVING COUNT(*) > 1.', r:'SELECT guild_id, COUNT(*) FROM players GROUP BY guild_id HAVING COUNT(*) > 1;'},
    texto: esPg
      ? {q:"Muestra la ficha con CONCAT(nickname, ' Nv.', level) como ficha.", r:"SELECT CONCAT(nickname, ' Nv.', level) AS ficha FROM players;"}
      : {q:'Muestra los nicknames en mayúsculas con UPPER.', r:'SELECT UPPER(nickname) FROM players;'},
    case: {q:"Muestra nickname y CASE WHEN level >= 20 THEN 'PRO' ELSE 'NOOB' END como rango.", r:"SELECT nickname, CASE WHEN level >= 20 THEN 'PRO' ELSE 'NOOB' END AS rango FROM players;"},
    cast: esPg
      ? {q:'Muestra nickname y level::text como nivel_txt.', r:'SELECT nickname, level::text AS nivel_txt FROM players;'}
      : {q:'Trae a los que sí tienen nivel: level IS NOT NULL.', r:'SELECT * FROM players WHERE level IS NOT NULL;'},
    joins: {q:'Muestra nickname del jugador y nombre de su guild.', r:'SELECT players.nickname, guilds.name FROM players JOIN guilds ON players.guild_id = guilds.id;'},
    autojoin: {q:'Muestra cada assassin y su mentor: assassins a JOIN assassins m ON a.mentor_id = m.id, columnas a.nickname y m.nickname.', r:'SELECT a.nickname, m.nickname FROM assassins a JOIN assassins m ON a.mentor_id = m.id;'},
    union: {q:'Junta nicknames de gods y champions con UNION.', r:'SELECT nickname FROM gods UNION SELECT nickname FROM champions;'},
    subquery: {q:'Trae a los de nivel mayor al promedio: level > (SELECT AVG(level) FROM players).', r:'SELECT * FROM players WHERE level > (SELECT AVG(level) FROM players);'},
    cte: {q:'Con WITH fuertes AS (SELECT * FROM players WHERE level >= 15) muestra todo de fuertes.', r:'WITH fuertes AS (SELECT * FROM players WHERE level >= 15) SELECT * FROM fuertes;'},
    window: {q:'Muestra nickname y ROW_NUMBER() OVER (ORDER BY level DESC) como puesto.', r:'SELECT nickname, ROW_NUMBER() OVER (ORDER BY level DESC) AS puesto FROM players;'},
    sucios: {q:'Datos sucios: trae a los que no tienen nickname o no tienen nivel. nickname IS NULL OR level IS NULL.', r:'SELECT * FROM players WHERE nickname IS NULL OR level IS NULL;'},
    recursivo: {q:'Cuenta del 1 al 5 con WITH RECURSIVE nums(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM nums WHERE n < 5) y muestra todo.', r:'WITH RECURSIVE nums(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM nums WHERE n < 5) SELECT * FROM nums;'},
    dialecto: esPg
      ? {q:'En Postgres, players donde nickname empiece con k sin importar mayúsculas, ILIKE.', r:"SELECT * FROM players WHERE nickname ILIKE 'k%';"}
      : {q:"En SQLite, players donde nickname empiece con K, con LIKE 'K%'.", r:"SELECT * FROM players WHERE nickname LIKE 'K%';"},
    proyecto: {q:'Reporte final: guild_id y COUNT(*) de players, agrupado, solo guilds con más de 1.', r:'SELECT guild_id, COUNT(*) FROM players GROUP BY guild_id HAVING COUNT(*) > 1;'}
  };
  var bolsa = Object.keys(pasosNivel).filter(function(n){ return tiene(n); });
  for(var a = bolsa.length - 1; a > 0; a--){
    var b = Math.floor(rand() * (a + 1));
    var t2 = bolsa[a]; bolsa[a] = bolsa[b]; bolsa[b] = t2;
  }
  var pasos = [{q:'[' + h.nombre + '] ' + h.ver, r:'SELECT * FROM players;'}];
  bolsa.slice(0,5).forEach(function(n){ pasos.push(pasosNivel[n]); });
  var repasos = [
    {q:'Repaso: muestra nickname y level de players.', r:'SELECT nickname, level FROM players;'},
    {q:'Repaso: muestra nickname y guild de players.', r:'SELECT nickname, guild FROM players;'},
    {q:'Repaso: muestra id y nickname de players.', r:'SELECT id, nickname FROM players;'},
    {q:'Repaso: muestra nickname y level de warriors.', r:'SELECT nickname, level FROM warriors;'},
    {q:'Repaso: muestra nickname y level de champions.', r:'SELECT nickname, level FROM champions;'}
  ];
  var ri2 = 0;
  while(pasos.length < 6 && ri2 < repasos.length) pasos.push(repasos[ri2++]);
  var jefe;
  if(tiene('joins') && tiene('orderby')) jefe = {q:'MINI JEFE 🔥 [' + h.nombre + '] Lista final: nickname y nombre de guild, solo guild ' + guild + ', nivel mayor o igual a ' + minNivel + ', ordenados por nivel descendente.', r:'SELECT players.nickname, guilds.name FROM players JOIN guilds ON players.guild_id = guilds.id WHERE players.guild_id = ' + guild + ' AND players.level >= ' + minNivel + ' ORDER BY players.level DESC;'};
  else if(tiene('between') && tiene('orderby')) jefe = {q:'MINI JEFE 🔥 [' + h.nombre + '] Lista final: guild ' + guild + ', nivel entre ' + minNivel + ' y 25, ordenados de mayor a menor.', r:'SELECT * FROM players WHERE guild_id = ' + guild + ' AND level BETWEEN ' + minNivel + ' AND 25 ORDER BY level DESC;'};
  else if(tiene('combo')) jefe = {q:'MINI JEFE 🔥 [' + h.nombre + '] Lista final: guild ' + guild + ' y nivel mayor o igual a ' + minNivel + '.', r:'SELECT * FROM players WHERE guild_id = ' + guild + ' AND level >= ' + minNivel + ';'};
  else jefe = {q:'MINI JEFE 🔥 [' + h.nombre + '] Muestra todos los jugadores del guild ' + guild + '.', r:'SELECT * FROM players WHERE guild_id = ' + guild + ';'};
  pasos.push(jefe);
  return pasos.map(function(p,i){
    return { q:'PASO ' + (i+1) + '/7 - ' + p.q, r:p.r, nivel:'diaria' };
  });
}
let diariaEsReRoll = false;
let diariaReRolls = parseInt(localStorage.getItem('diaria_rerolls') || '0');
let diariaReRollFecha = localStorage.getItem('diaria_rerolls_fecha') || '';
function resetReRollsSiEsNuevoDia(){
  let hoy = hoyStr();
  if(diariaReRollFecha !== hoy){
    diariaReRolls = 0;
    diariaReRollFecha = hoy;
    localStorage.setItem('diaria_rerolls', '0');
    localStorage.setItem('diaria_rerolls_fecha', hoy);
  }
}
function hacerReRollDiaria(){
  resetReRollsSiEsNuevoDia();
  if(examenActivo || misionActiva || diariaActiva) return alert('Termina lo que estas haciendo primero.');
  if(diariaReRolls >= 2) return alert('❌ Ya usaste tus 2 re-rolls de hoy. Vuelve mañana.');
  if(xp < 100) return alert('😢 Te faltan XP. Tienes ' + xp + ' y el re-roll cuesta 100 XP.');
  xp -= 100;
  diariaReRolls++;
  localStorage.setItem('diaria_rerolls', String(diariaReRolls));
  localStorage.setItem('diaria_rerolls_fecha', hoyStr());
  guardar();
  alert('🔄 Re-roll ' + diariaReRolls + '/2 usado. -100 XP.');
  iniciarDiaria(true);
}
function iniciarDiaria(esReRoll){
  if(window._diariaTerminada){
    window._diariaTerminada = false;
    el('btnDiaria').textContent = '📅 MISIÓN DIARIA';
    siguiente();
    return;
  }
  resetReRollsSiEsNuevoDia();
  if(examenActivo || misionActiva || diariaActiva){
    window._diariaElegida = false;
    return alert('Termina lo que estas haciendo primero.');
  }
  if(!esReRoll && !window._diariaElegida && !diariaHechaHoy()){
    el('tema').textContent = '📅 MISIÓN DIARIA';
    el('pregunta').innerHTML = 'Elige tu diaria de hoy. Una sola cuenta, la que elijas.';
    el('opciones').innerHTML =
      '<button class="btn" onclick="elegirDiaria(false)">📅 DIARIA CLÁSICA<br><small>Mini proyecto, sin pista</small></button>' +
      '<button class="btn" onclick="elegirDiaria(true)" style="background:#00e5ff;color:#000">🤖 DIARIA IA<br><small>Audita a la IA: ¿está bien o mal?</small></button>';
    el('msg').textContent = '';
    return;
  }
  window._diariaElegida = false;
  if(!esReRoll && diariaHechaHoy()){
    el('diariaBox').style.display = 'block';
    el('diariaBox').innerHTML = '📅 DIARIA COMPLETADA HOY<br>Re-rolls usados: ' + diariaReRolls + '/2<br><br>' +
      (diariaReRolls < 2 ? '<button onclick="hacerReRollDiaria()">🔄 OTRA DIARIA POR 100 XP (' + (2 - diariaReRolls) + ' restantes)</button>' : '❌ Ya usaste tus 2 re-rolls. Vuelve mañana.');
    return;
  }
  diariaEsReRoll = !!esReRoll;
  diariaActiva = true;
  diariaIdx = 0;
  diariaScore = 0;
  diariaPreguntas = construirDiaria();
  window._diariaIAInicio = Date.now();
  el('btnPista').disabled = !window._diariaIA;
  el('btnPista').textContent = window._diariaIA ? '💡 VER PISTA' : '🚫 SIN PISTA EN DIARIA';
  if(window._diariaIA){
    alert('🤖 DIARIA IA - AUDITORÍA' + (diariaEsReRoll ? ' - RE-ROLL ' + diariaReRolls + '/2' : '') + '\n\nLa IA te entregó 7 consultas. Unas están bien, otras traen error.\n1) Di si está bien o mal\n2) Si está mal, di qué parte\n3) Tipea la corregida\n\nNecesitas 5/7 para pasar +50 XP. Contra reloj.');
  } else {
    alert('🎯 MISIÓN DIARIA' + (diariaEsReRoll ? ' - RE-ROLL ' + diariaReRolls + '/2' : ' - MINI PROYECTO') + '\n\n7 pasos de un solo caso, solo con tus niveles guardados: ' + nivelesHechos.join(', ') + '\nNecesitas 5/7 para pasar +50 XP.');
  }
  siguienteDiaria();
}
function escHtml(s){
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
var escHTML = escHtml;
function siguienteDiaria(){
  if(diariaIdx >= diariaTotal){ terminarDiaria(); return; }
  respondido = false;
  window._iaPaso = 0;
  window._iaParcial = false;
  el('msg').textContent = '';
  el('ayudaBox').style.display = 'none';
  if(el('pythonBox')) el('pythonBox').style.display = 'none';
  if(el('resultadoBox')) el('resultadoBox').style.display = 'none';
  var cur = diariaPreguntas[diariaIdx];
  el('tema').textContent = (window._diariaIA ? '🤖 DIARIA IA ' : '🎯 MISIÓN DIARIA ') + (diariaIdx+1) + '/7 - Score: ' + diariaScore + (diariaEsReRoll ? ' - RE-ROLL' : '');
  el('contador').textContent = 'DIARIA - Paso ' + (diariaIdx+1) + ' / 7';
  el('barra').style.width = (diariaIdx / diariaTotal * 100) + '%';
  el('esquemaBox').style.display = 'none';
  resp = cur.r; respReal = cur.r; modo = 'type'; window._lastOpts = null;
  mostrarTablasNivel('groupby', window._diariaIA ? cur.consulta : cur.r);
  el('ayuda').textContent = window._diariaIA ? (cur.h || '') : '';
  if(window._diariaIA){
    window._iaPaso = 1;
    var pedido = String(cur.q).replace(/\s*Tipea:?\s*$/i, '');
    el('pregunta').innerHTML = '🤖 La IA te entregó esto. Pedido: ' + pedido +
      '<br><br><code style="display:block;background:#000;color:#00ff9d;padding:10px;white-space:pre-wrap;word-break:break-word">' + escHtml(cur.consulta) + '</code>' +
      '<br>¿Está bien o está mal?';
    el('opciones').innerHTML =
      '<button class="btn" onclick="responderDiariaIA(true)" style="background:#00ff9d;color:#000">✅ ESTÁ BIEN</button>' +
      '<button class="btn" onclick="responderDiariaIA(false)" style="background:#ff3355;color:#fff">❌ ESTÁ MAL</button>';
    return;
  }
  el('pregunta').innerHTML = cur.q;
  renderOpciones(false);
  var inpD = el('inpResp');
  if(inpD) inpD.disabled = false;
}
// Paso 1 y 2 de la auditoría IA
function responderDiariaIA(dijoBien){
  var cur = diariaPreguntas[diariaIdx];
  if(window._iaPaso === 1){
    if(dijoBien === cur.estaBien && cur.estaBien){
      diariaScore++;
      respondido = true;
      el('msg').innerHTML = '<span class="good">✅ CORRECTO, la IA sí la hizo bien. Llevas ' + diariaScore + '/' + (diariaIdx+1) + '</span>';
      sonidoGamer('bien');
      el('msg').innerHTML += '<br><button class="btn" onclick="intentarSiguiente()" style="background:#00ff9d;color:#000;margin-top:8px">▶ SIGUIENTE</button>';
      return;
    }
    if(dijoBien !== cur.estaBien){
      respondido = true;
      el('msg').innerHTML = '<span class="bad">❌ ' + (cur.estaBien ? 'Estaba BIEN y dijiste que mal. No todo lo de la IA está mal.' : 'Estaba MAL y la dejaste pasar. Error: ' + escHtml(cur.parte)) + '<br>Correcta era:<br><code>' + escHtml(cur.r) + '</code></span>';
      sonidoGamer('mal');
      el('msg').innerHTML += '<br><button class="btn" onclick="intentarSiguiente()" style="background:#00ff9d;color:#000;margin-top:8px">▶ SIGUIENTE</button>';
      return;
    }
    // Dijo mal y sí está mal: paso 2
    window._iaPaso = 2;
    window._iaParcial = true;
    el('pregunta').innerHTML = '🔍 Bien, cachaste que está mal. ¿Qué parte está mal?' +
      '<br><br><code style="display:block;background:#000;color:#00ff9d;padding:10px;white-space:pre-wrap;word-break:break-word">' + escHtml(cur.consulta) + '</code>';
    el('opciones').innerHTML = cur.opcionesParte.map(function(op,i){
      return '<button class="btn" onclick="responderParteIA(' + i + ')">' + escHtml(op) + '</button>';
    }).join('');
    el('msg').textContent = '';
    return;
  }
}
function responderParteIA(i){
  var cur = diariaPreguntas[diariaIdx];
  if(window._iaPaso !== 2) return;
  if(cur.opcionesParte[i] !== cur.parte){
    respondido = true;
    window._iaParcial = false;
    el('msg').innerHTML = '<span class="bad">❌ No era eso. El error era: ' + escHtml(cur.parte) + '<br>Correcta era:<br><code>' + escHtml(cur.r) + '</code></span>';
    sonidoGamer('mal');
    el('msg').innerHTML += '<br><button class="btn" onclick="intentarSiguiente()" style="background:#00ff9d;color:#000;margin-top:8px">▶ SIGUIENTE</button>';
    return;
  }
  // Paso 3: tipear la corregida
  window._iaPaso = 3;
  el('pregunta').innerHTML = '✍️ Exacto. Ahora tipea la consulta corregida:' +
    '<br><br><code style="display:block;background:#000;color:#ffcc00;padding:10px;white-space:pre-wrap;word-break:break-word">' + escHtml(cur.consulta) + '</code>';
  el('msg').textContent = '';
  renderOpciones(false);
  var inpD = el('inpResp');
  if(inpD){ inpD.disabled = false; inpD.value = ''; inpD.focus(); }
}
function checarDiaria(val){
  if(respondido) return;
  if(window._diariaIA && window._iaPaso !== 3) return;
  const tipeoOk = normJoin(val || '') === normJoin(respReal);
  const ok = window._diariaIA ? (tipeoOk && window._iaParcial) : tipeoOk;
  respondido = true;
  var inpD = el('inpResp');
  if(inpD) inpD.disabled = true;
  if(ok) diariaScore++;
  el('msg').innerHTML = ok
    ? `<span class="good">✅ CORRECTA - Llevas ${diariaScore}/${diariaIdx+1}</span>`
    : `<span class="bad">❌ INCORRECTA - Correcta era:<br><code>${escHtml(respReal)}</code></span>`;
  actualizarPythonBox();
  mostrarResultado(tipeoOk ? val : respReal);
  if(ok) sonidoGamer('bien'); else sonidoGamer('mal');
  el('msg').innerHTML += '<br><button class="btn" onclick="intentarSiguiente()" style="background:#00ff9d;color:#000;margin-top:8px">▶ SIGUIENTE</button>';
}
function terminarDiaria(){
  diariaActiva = false;
  window._iaPaso = 0;
  if(el('tablasBox')) el('tablasBox').style.display = 'none';
  window._diariaTerminada = true;
  el('btnDiaria').textContent = '↩️ VOLVER A NIVELES';
  var paso = diariaScore >= diariaNecesario;
  var segundos = window._diariaIAInicio ? Math.round((Date.now() - window._diariaIAInicio) / 1000) : 0;
  var tiempoTxt = window._diariaIA ? '<br>⏱️ Auditoría en ' + segundos + ' segundos' : '';
  registrarDiariaHoy(diariaScore);
  pintarCalendario();
  el('tema').textContent = window._diariaIA ? '🤖 DIARIA IA TERMINADA' : '🎯 MISIÓN DIARIA TERMINADA';
  el('pregunta').innerHTML = paso ? '🎉 ¡MISIÓN DIARIA COMPLETADA! 🎉<br>Score: ' + diariaScore + '/7 - +50 XP' + tiempoTxt : '😢 NO PASASTE LA DIARIA<br>Score: ' + diariaScore + '/7 - Necesitabas 5/7' + tiempoTxt;
  el('opciones').innerHTML = '<div style="text-align:center;padding:14px;color:#fff">' + (paso ? '¡Calentamiento listo! Ahora dale a tu nivel.' : 'Mañana tienes otra, no pierdes progreso.') + '</div>';
  if(el('resultadoBox')) el('resultadoBox').style.display = 'none';
  el('btnPista').disabled = false;
  el('btnPista').textContent = '💡 VER PISTA';
  el('contador').textContent = 'Diaria terminada';
  el('barra').style.width = '100%';
  if(!diariaEsReRoll){ lsSet('diariaFecha_sqljourney', hoyStr()); }
  if(paso){
    xp += 50;
    if(!diariaEsReRoll){ stats.diariaHechas = (stats.diariaHechas || 0) + 1; }
    alert('🎉 ¡MISIÓN DIARIA COMPLETADA! +50 XP' + (window._diariaIA ? '\nAuditoría en ' + segundos + ' segundos' : '') + (diariaEsReRoll ? ' (Re-roll, no cuenta en tu contador de diarias)' : ''));
  } else {
    alert('😢 No pasaste la diaria de hoy. Mañana tienes otra.');
  }
  if(!diariaEsReRoll){
    el('diariaBox').style.display = 'block';
    el('diariaBox').innerHTML = '📅 DIARIA COMPLETADA HOY<br>Re-rolls usados: ' + diariaReRolls + '/2<br><br>' +
      (diariaReRolls < 2 ? '<button onclick="hacerReRollDiaria()">🔄 OTRA DIARIA POR 100 XP (' + (2 - diariaReRolls) + ' restantes)</button>' : '❌ Ya usaste tus 2 re-rolls. Vuelve mañana.');
  }
  diariaEsReRoll = false;
  guardar();
  actualizarBurbujaRacha();
}
pintarCalendario();
// Inicia examen o prestigio
function iniciarExamen(){
  if(window._examenTerminado){
    window._examenTerminado = false;
    el('btnExamen').textContent = '📝 INICIAR EXAMEN';
    siguiente();
    return;
  }
  if(examenActivo){ siguienteExamen(); return; }
  if(diariaActiva) return alert('Termina tu misión diaria primero.');
  var normales = examenesPasados - (stats.examenesPrestigio || 0);
  var deberNormal = Math.floor(nivelesCompletados / 3);
  var deberPrest = Math.floor(nivelesCompletados / 5);
  var faltaPrest = nivelesCompletados >= 5 && (stats.examenesPrestigio || 0) < deberPrest;
  var faltaNormal = nivelesCompletados >= 3 && normales < deberNormal;
  if(!faltaPrest && !faltaNormal){
    if(nivelesCompletados < 3) alert('📝 Necesitas 3 niveles. Llevas ' + nivelesCompletados + '/3.');
    else alert('🔒 Ya hiciste tu examen y tu prestigio de este bloque.\n📝 Siguiente examen: nivel ' + ((normales + 1) * 3) + '\n🔥 Siguiente prestigio: nivel ' + (((stats.examenesPrestigio || 0) + 1) * 5));
    return;
  }
  examenEsPrestigio = faltaPrest;
  examenTotal = examenEsPrestigio ? 15 : 10;
  examenNecesario = examenEsPrestigio ? 11 : 7;
  examenActivo = true; examenIdx = 0; examenScore = 0; examenPreguntas = [];
  if(examenEsPrestigio){
    var pasos = construirPrestigioDinamico();
    for(var i = 0; i < pasos.length; i++) examenPreguntas.push({ n:'prestigio_dinamico', id:i });
  } else {
    // Solo niveles acreditados en este dialecto
    var pool = ORDEN_NIVELES.filter(function(t){ return nivelesHechos.includes(t); });
    if(!pool.length) pool = ['intro','distinct','where'];
    for(var i = 0; i < examenTotal; i++){
      var nAzar = pool[Math.floor(Math.random() * pool.length)];
      var arrLen = (PASOS_POR_NIVEL[nAzar] || []).length;
      var idPractica = 10 + Math.floor(Math.random() * Math.max(1, arrLen - 10));
      examenPreguntas.push({ n: nAzar, id: idPractica });
    }
  }
  el('btnExamen').textContent = '📝 EXAMEN EN CURSO';
  el('btnPista').disabled = true;
  el('btnPista').textContent = '🚫 SIN PISTA EN EXAMEN';
  alert((examenEsPrestigio ? '🔥 EXAMEN DE PRESTIGIO DINAMICO 🔥\n\nTu proyecto se armo solo con tus ultimos 5 niveles: ' + nivelesHechos.slice(-5).map(function(n){ return NIV_TIT[n]; }).join(', ') + '\n\n' : '📝 EXAMEN 📝\n\n') + examenTotal + ' preguntas - Necesitas ' + examenNecesario + '/' + examenTotal + ' para pasar.');
  siguienteExamen();
}
// Muestra siguiente pregunta examen
function siguienteExamen(){
  if(examenIdx >= examenTotal){ terminarExamen(); return; }
  respondido = false;
  el('msg').textContent = '';
  el('ayudaBox').style.display = 'none';
  if(el('resultadoBox')) el('resultadoBox').style.display = 'none';
  if(el('pythonBox')) el('pythonBox').style.display = 'none';
  el('esquemaBox').style.display = 'none';
  if(examenEsPrestigio){
    mostrarTablasNivel('groupby');
  } else if(el('tablasBox')){
    el('tablasBox').style.display = 'none';
  }
  var cur = examenPreguntas[examenIdx];
  el('tema').textContent = (examenEsPrestigio ? '🔥 EXAMEN DE PRESTIGIO - PROYECTO ' : '📝 EXAMEN ') + (examenIdx + 1) + '/' + examenTotal + ' - Score: ' + examenScore;
  el('contador').textContent = 'EXAMEN - Pregunta ' + (examenIdx + 1) + ' / ' + examenTotal;
  el('barra').style.width = ((examenIdx + 1) / examenTotal * 100) + '%';
  var conceptos = [
    ['DISTINCT','distinct'], [' IN ','in'], ['BETWEEN','between'],
    ['ILIKE','like'], ['LIKE','like'], [' AS ','alias'],
    ['ROUND','round'], ['ORDER BY','orderby'], ['LIMIT','orderby'],
    ['COUNT','agregados'], ['SUM(','agregados'], ['AVG(','agregados'],
    ['GROUP BY','groupby'], ['HAVING','having'],
    ['UPPER','texto'], ['LOWER','texto'], ['POSITION','texto'], ['CONCAT','texto'],
    ['CASE','case'], ['FILTER','case'], ['CAST','cast'], ['::','cast'],
    ['EXTRACT','fechas'], ['TO_CHAR','fechas'], ['NOW()','fechas'],
    ['JOIN','joins'], ['UNION','union'], ['OVER','window'],
    ['INSERT','insert'], ['UPDATE','update'], ['DELETE','delete'],
    ['CREATE TABLE','crear'], ['IDENTITY','crear'],
    ['CREATE INDEX','index'], ['EXPLAIN','index'],
    ['BEGIN','transacciones'], ['RECURSIVE','recursivo']
  ];
  function conceptosOk(respTxt){
    var r = ' ' + String(respTxt).toUpperCase() + ' ';
    if(nivelesHechos.indexOf('subquery') === -1 && r.indexOf('(SELECT') !== -1) return false;
    if(nivelesHechos.indexOf('cte') === -1 && r.indexOf('WITH ') !== -1) return false;
    for(var c = 0; c < conceptos.length; c++){
      if(r.indexOf(conceptos[c][0]) !== -1 && nivelesHechos.indexOf(conceptos[c][1]) === -1) return false;
    }
    return true;
  }
  var g;
  if(cur.n == 'prestigio_dinamico'){
    var paso = PRESTIGIO_DINAMICO[cur.id];
    g = { q: campoDialecto(paso.q), modo:'type', resp: campoDialecto(paso.r), h:'' };
  } else {
    g = gen(cur.n, cur.id);
    var intentos = 0;
    while((g.modo !== 'type' || !conceptosOk(g.resp)) && intentos < 20){
      var arrLen = (PASOS_POR_NIVEL[cur.n] || []).length;
      g = gen(cur.n, 10 + Math.floor(Math.random() * Math.max(1, arrLen - 10)));
      intentos++;
    }
    if(g.modo !== 'type'){
      g.modo = 'type';
      g.opts = null;
    }
  }
  resp = g.resp; respReal = g.resp; modo = 'type'; window._lastOpts = null;
  el('pregunta').innerHTML = g.q;
  el('ayuda').textContent = '';
  renderOpciones(true);
  var inpE = el('inpResp');
  if(inpE) inpE.disabled = false;
}
// Revisa respuesta de examen
function checarExamen(val){
  if(respondido) return;
  var ok = normJoin(val || '') === normJoin(respReal);
  respondido = true;
  var inpE = el('inpResp');
  if(inpE) inpE.disabled = true;
  if(ok){ examenScore++; el('msg').innerHTML = '<span class="good">✅ CORRECTA - Llevas ' + examenScore + '/' + (examenIdx + 1) + '</span>'; }
  else { el('msg').innerHTML = '<span class="bad">❌ INCORRECTA - Correcta era:<br><code>' + String(respReal).replace(/</g,'&lt;') + '</code></span>'; }
  el('msg').innerHTML += '<br><button class="btn" onclick="siguientePreguntaExamen()" style="background:#00ff9d;color:#000;margin-top:8px">▶ SIGUIENTE</button>';
  if(typeof actualizarPythonBox === 'function') actualizarPythonBox(respReal);
  if(typeof mostrarResultado === 'function') mostrarResultado(ok ? val : respReal);
  if(ok) sonidoGamer('bien'); else sonidoGamer('mal');
}
// Avanza pregunta de examen
function siguientePreguntaExamen(){
  examenIdx++;
  siguienteExamen();
}
// Termina y premia examen
function terminarExamen(){
  examenActivo = false;
  window._examenTerminado = true;
  if(el('tablasBox')) el('tablasBox').style.display = 'none';
  if(el('resultadoBox')) el('resultadoBox').style.display = 'none';
  if(el('pythonBox')) el('pythonBox').style.display = 'none';
  el('esquemaBox').style.display = 'none';
  el('msg').textContent = '';
  var paso = examenScore >= examenNecesario;
  el('tema').textContent = '📝 EXAMEN TERMINADO';
  el('pregunta').innerHTML = paso ? '🎉 ¡PASASTE EL EXAMEN! 🎉<br>Score: ' + examenScore + '/' + examenTotal : '😢 REPROBASTE<br>Score: ' + examenScore + '/' + examenTotal;
  el('opciones').innerHTML = '<div style="text-align:center;padding:14px;color:#fff">' + (paso ? '¡Eres un monstruo!' : 'Repasalo y vuelve a intentarlo.') + '</div>';
  el('btnExamen').textContent = '↩️ VOLVER A NIVELES';
  el('btnPista').disabled = false;
  el('btnPista').textContent = '💡 VER PISTA';
  el('contador').textContent = 'Examen terminado';
  el('barra').style.width = '100%';
  if(paso){
    examenesPasados++;
    if(examenEsPrestigio) stats.examenesPrestigio = (stats.examenesPrestigio || 0) + 1;
    if(!examenEsPrestigio && examenScore === examenTotal) stats.examenesPerfectos = (stats.examenesPerfectos || 0) + 1;
    xp += examenEsPrestigio ? 200 : 100;
    alert(examenEsPrestigio ? '🏆 ¡EXAMEN DE PRESTIGIO PASADO! +200 XP' : '🎉 ¡EXAMEN PASADO! +100 XP');
  } else {
    alert('😢 REPROBASTE. Necesitabas ' + examenNecesario + '/' + examenTotal + ' para pasar.');
  }
  guardar(); actualizarBurbujaRacha();
}
// ===== Niveles =====
var PASOS_POR_NIVEL = {
intro: [
  {q:'TEORÍA 1/10 - ¿Qué es SQL?', r:'El idioma para hablarle a una base de datos', h:'SQL = idioma de bases de datos'},
  {q:'TEORÍA 2/10 - ¿Para qué sirve SQL?', r:'Para guardar, buscar, filtrar y ordenar datos', h:'Guardar, buscar, filtrar, ordenar'},
  {q:'TEORÍA 3/10 - ¿Cuáles son los elementos esenciales de un SELECT?', r:'SELECT - FROM', h:'SELECT qué quieres, FROM de qué tabla'},
  {q:'TEORÍA 4/10 - ¿Qué hace SELECT?', r:'Elige qué columnas quieres ver', h:'SELECT = qué'},
  {q:'TEORÍA 5/10 - ¿Qué hace FROM?', r:'Dice de qué tabla sacas los datos', h:'FROM = de dónde'},
  {q:'TEORÍA 6/10 - ¿Cuál línea está CORRECTA para ver toda la tabla players?', r:'SELECT * FROM players;', h:'SELECT * FROM tabla'},
  {q:'TEORÍA 7/10 - ¿Cuál línea está INCORRECTA?', r:'SELECT FROM players;', h:'Le falta qué quieres ver'},
  {q:'TEORÍA 8/10 - ¿Cuál línea está CORRECTA para ver solo nickname?', r:'SELECT nickname FROM players;', h:'SELECT columna FROM tabla'},
  {q:'TEORÍA 9/10 - ¿Cuál línea está CORRECTA para ver nickname y level?', r:'SELECT nickname, level FROM players;', h:'Con coma entre columnas'},
  {q:'TEORÍA 10/10 - ¿Cuál línea está INCORRECTA?', r:'SELECT nickname players;', h:'Le falta FROM'},
  {q:'Muestra toda la tabla <b>players</b>. Tipea:', r:'SELECT * FROM players', h:'SELECT * FROM tabla', n:1},
  {q:'Muestra toda la tabla <b>warriors</b>. Tipea:', r:'SELECT * FROM warriors', h:'SELECT * FROM tabla', n:1},
  {q:'Muestra toda la tabla <b>matches</b>. Tipea:', r:'SELECT * FROM matches', h:'SELECT * FROM tabla', n:1},
  {q:'Muestra toda la tabla <b>guilds</b>. Tipea:', r:'SELECT * FROM guilds', h:'SELECT * FROM tabla', n:1},
  {q:'Muestra toda la tabla <b>assassins</b>. Tipea:', r:'SELECT * FROM assassins', h:'SELECT * FROM tabla', n:1},
  {q:'Muestra toda la tabla <b>gods</b>. Tipea:', r:'SELECT * FROM gods', h:'SELECT * FROM tabla', n:1},
  {q:'Muestra toda la tabla <b>champions</b>. Tipea:', r:'SELECT * FROM champions', h:'SELECT * FROM tabla', n:1},
  {q:'Muestra <b>nickname</b> de players. Tipea:', r:'SELECT nickname FROM players', h:'SELECT columna FROM tabla', n:1},
  {q:'Muestra <b>level</b> de players. Tipea:', r:'SELECT level FROM players', h:'SELECT columna FROM tabla', n:1},
  {q:'Muestra <b>guild</b> de players. Tipea:', r:'SELECT guild FROM players', h:'SELECT columna FROM tabla', n:1},
  {q:'Muestra <b>id</b> de players. Tipea:', r:'SELECT id FROM players', h:'SELECT columna FROM tabla', n:1},
  {q:'Muestra <b>created_at</b> de players. Tipea:', r:'SELECT created_at FROM players', h:'SELECT columna FROM tabla', n:1},
  {q:'Muestra <b>score</b> de matches. Tipea:', r:'SELECT score FROM matches', h:'SELECT columna FROM tabla', n:1},
  {q:'Muestra <b>fecha</b> de matches. Tipea:', r:'SELECT fecha FROM matches', h:'SELECT columna FROM tabla', n:1},
  {q:'Muestra <b>name</b> de guilds. Tipea:', r:'SELECT name FROM guilds', h:'SELECT columna FROM tabla', n:1},
  {q:'Muestra <b>power</b> de warriors. Tipea:', r:'SELECT power FROM warriors', h:'SELECT columna FROM tabla', n:1},
  {q:'Muestra <b>nickname, level</b> de players. Tipea:', r:'SELECT nickname, level FROM players', h:'SELECT a, b FROM tabla', n:2},
  {q:'Muestra <b>id, nickname</b> de players. Tipea:', r:'SELECT id, nickname FROM players', h:'SELECT a, b FROM tabla', n:2},
  {q:'Muestra <b>nickname, guild</b> de players. Tipea:', r:'SELECT nickname, guild FROM players', h:'SELECT a, b FROM tabla', n:2},
  {q:'Muestra <b>level, nickname</b> de players. Tipea:', r:'SELECT level, nickname FROM players', h:'El orden que pides es el que sale', n:2},
  {q:'Muestra <b>nickname, power</b> de warriors. Tipea:', r:'SELECT nickname, power FROM warriors', h:'SELECT a, b FROM tabla', n:2},
  {q:'Muestra <b>player_id, score</b> de matches. Tipea:', r:'SELECT player_id, score FROM matches', h:'SELECT a, b FROM tabla', n:2},
  {q:'Muestra <b>id, name</b> de guilds. Tipea:', r:'SELECT id, name FROM guilds', h:'SELECT a, b FROM tabla', n:2},
  {q:'Muestra <b>nickname, level</b> de assassins. Tipea:', r:'SELECT nickname, level FROM assassins', h:'SELECT a, b FROM tabla', n:2},
  {q:'Muestra <b>nickname, mentor_id</b> de assassins. Tipea:', r:'SELECT nickname, mentor_id FROM assassins', h:'SELECT a, b FROM tabla', n:2},
  {q:'Muestra <b>nickname, level</b> de gods. Tipea:', r:'SELECT nickname, level FROM gods', h:'SELECT a, b FROM tabla', n:2},
  {q:'Muestra <b>nickname, level</b> de champions. Tipea:', r:'SELECT nickname, level FROM champions', h:'SELECT a, b FROM tabla', n:2},
  {q:'Muestra <b>guild_id</b> de players. Tipea:', r:'SELECT guild_id FROM players', h:'SELECT columna FROM tabla', n:2},
  {q:'Muestra <b>guild_id</b> de warriors. Tipea:', r:'SELECT guild_id FROM warriors', h:'SELECT columna FROM tabla', n:2},
  {q:'Muestra <b>referido_id</b> de players. Tipea:', r:'SELECT referido_id FROM players', h:'SELECT columna FROM tabla', n:2},
  {q:'Muestra <b>nickname, level, power</b> de warriors. Tipea:', r:'SELECT nickname, level, power FROM warriors', h:'Coma entre cada columna', n:3},
  {q:'Muestra <b>player_id, score, fecha</b> de matches. Tipea:', r:'SELECT player_id, score, fecha FROM matches', h:'Coma entre cada columna', n:3},
  {q:'Muestra <b>id, nickname, level, guild</b> de players. Tipea:', r:'SELECT id, nickname, level, guild FROM players', h:'Coma entre cada columna', n:3},
  {q:'Muestra <b>nickname, level, guild, created_at</b> de players. Tipea:', r:'SELECT nickname, level, guild, created_at FROM players', h:'Coma entre cada columna', n:3},
  {q:'Muestra <b>id, nickname, guild_id</b> de warriors. Tipea:', r:'SELECT id, nickname, guild_id FROM warriors', h:'Coma entre cada columna', n:3},
  {q:'Muestra <b>id, nickname, mentor_id, guild_id</b> de assassins. Tipea:', r:'SELECT id, nickname, mentor_id, guild_id FROM assassins', h:'Coma entre cada columna', n:3},
  {q:'Muestra <b>score, fecha</b> de matches. Tipea:', r:'SELECT score, fecha FROM matches', h:'SELECT a, b FROM tabla', n:3},
  {q:'Muestra <b>fecha, score</b> de matches. Tipea:', r:'SELECT fecha, score FROM matches', h:'El orden que pides es el que sale', n:3},
  {q:'Muestra <b>name, id</b> de guilds. Tipea:', r:'SELECT name, id FROM guilds', h:'El orden que pides es el que sale', n:3},
  {q:'BOSS: Muestra <b>id, nickname, level, guild, guild_id, referido_id, created_at</b> de players. Tipea:', r:'SELECT id, nickname, level, guild, guild_id, referido_id, created_at FROM players', h:'BOSS intro, todas las columnas sin *', n:3}
],
distinct: [
  {q:'TEORÍA 1/10 - ¿Qué hace DISTINCT?', r:'Quita los duplicados, deja cada valor una sola vez', h:'DISTINCT = sin repetidos'},
  {q:'TEORÍA 2/10 - ¿Para qué sirve DISTINCT?', r:'Para ver valores únicos sin que se repitan', h:'Ver únicos'},
  {q:'TEORÍA 3/10 - ¿Cómo es la estructura de DISTINCT?', r:'SELECT DISTINCT columna FROM tabla', h:'DISTINCT va después de SELECT'},
  {q:'TEORÍA 4/10 - Si guild Nova sale 5 veces, con DISTINCT ¿cuántas veces sale?', r:'1 vez', h:'Solo 1 vez'},
  {q:'TEORÍA 5/10 - ¿Dónde va DISTINCT?', r:'Después de SELECT', h:'SELECT DISTINCT'},
  {q:'TEORÍA 6/10 - ¿Cuál línea está CORRECTA para ver guild distintos?', r:'SELECT DISTINCT guild FROM players;', h:'SELECT DISTINCT columna'},
  {q:'TEORÍA 7/10 - ¿Cuál línea está INCORRECTA?', r:'SELECT guild DISTINCT FROM players;', h:'DISTINCT va después de SELECT, no después de columna'},
  {q:'TEORÍA 8/10 - ¿Cuál línea está CORRECTA para contar guild distintos?', r:'SELECT COUNT(DISTINCT guild) FROM players;', h:'COUNT + DISTINCT'},
  {q:'TEORÍA 9/10 - ¿Cuál línea está CORRECTA con WHERE?', r:'SELECT DISTINCT guild_id FROM warriors WHERE power > 50;', h:'DISTINCT + WHERE sí se puede'},
  {q:'TEORÍA 10/10 - ¿Cuál línea está INCORRECTA?', r:'SELECT DISTINCT FROM players;', h:'Le falta la columna'},
  {q:'Muestra los <b>guild distintos</b> de players. Tipea:', r:'SELECT DISTINCT guild FROM players', h:'SELECT DISTINCT columna', n:1},
  {q:'Muestra los <b>guild_id distintos</b> de warriors. Tipea:', r:'SELECT DISTINCT guild_id FROM warriors', h:'SELECT DISTINCT columna', n:1},
  {q:'Muestra los <b>nickname distintos</b> de players. Tipea:', r:'SELECT DISTINCT nickname FROM players', h:'SELECT DISTINCT columna', n:1},
  {q:'Muestra los <b>level distintos</b> de players. Tipea:', r:'SELECT DISTINCT level FROM players', h:'SELECT DISTINCT columna', n:1},
  {q:'Muestra los <b>level distintos</b> de warriors. Tipea:', r:'SELECT DISTINCT level FROM warriors', h:'SELECT DISTINCT columna', n:1},
  {q:'Muestra los <b>power distintos</b> de warriors. Tipea:', r:'SELECT DISTINCT power FROM warriors', h:'SELECT DISTINCT columna', n:1},
  {q:'Muestra los <b>guild_id distintos</b> de players. Tipea:', r:'SELECT DISTINCT guild_id FROM players', h:'SELECT DISTINCT columna', n:1},
  {q:'Muestra los <b>guild_id distintos</b> de assassins. Tipea:', r:'SELECT DISTINCT guild_id FROM assassins', h:'SELECT DISTINCT columna', n:1},
  {q:'Muestra los <b>mentor_id distintos</b> de assassins. Tipea:', r:'SELECT DISTINCT mentor_id FROM assassins', h:'SELECT DISTINCT columna', n:1},
  {q:'Muestra los <b>player_id distintos</b> de matches. Tipea:', r:'SELECT DISTINCT player_id FROM matches', h:'SELECT DISTINCT columna', n:1},
  {q:'Muestra los <b>score distintos</b> de matches. Tipea:', r:'SELECT DISTINCT score FROM matches', h:'SELECT DISTINCT columna', n:1},
  {q:'Muestra los <b>name distintos</b> de guilds. Tipea:', r:'SELECT DISTINCT name FROM guilds', h:'SELECT DISTINCT columna', n:1},
  {q:'Muestra los <b>level distintos</b> de gods. Tipea:', r:'SELECT DISTINCT level FROM gods', h:'SELECT DISTINCT columna', n:1},
  {q:'Muestra los <b>level distintos</b> de champions. Tipea:', r:'SELECT DISTINCT level FROM champions', h:'SELECT DISTINCT columna', n:1},
  {q:'Muestra los <b>created_at distintos</b> de players. Tipea:', r:'SELECT DISTINCT created_at FROM players', h:'SELECT DISTINCT columna', n:1},
  {q:'Cuenta <b>guild distintos</b> de players. Tipea:', r:'SELECT COUNT(DISTINCT guild) FROM players', h:'COUNT(DISTINCT columna)', n:2},
  {q:'Cuenta <b>guild_id distintos</b> de warriors. Tipea:', r:'SELECT COUNT(DISTINCT guild_id) FROM warriors', h:'COUNT(DISTINCT columna)', n:2},
  {q:'Cuenta <b>player_id distintos</b> de matches. Tipea:', r:'SELECT COUNT(DISTINCT player_id) FROM matches', h:'COUNT(DISTINCT columna)', n:2},
  {q:'Cuenta <b>mentor_id distintos</b> de assassins. Tipea:', r:'SELECT COUNT(DISTINCT mentor_id) FROM assassins', h:'COUNT(DISTINCT columna)', n:2},
  {q:'Cuenta <b>level distintos</b> de players. Tipea:', r:'SELECT COUNT(DISTINCT level) FROM players', h:'COUNT(DISTINCT columna)', n:2},
  {q:'Muestra <b>DISTINCT guild</b> de players donde <b>level > 10</b>. Tipea:', r:'SELECT DISTINCT guild FROM players WHERE level > 10', h:'DISTINCT + WHERE', n:2},
  {q:'Muestra <b>DISTINCT guild_id</b> de warriors donde <b>power > 50</b>. Tipea:', r:'SELECT DISTINCT guild_id FROM warriors WHERE power > 50', h:'DISTINCT + WHERE', n:2},
  {q:'Muestra <b>DISTINCT nickname</b> de players donde <b>level > 10</b>. Tipea:', r:'SELECT DISTINCT nickname FROM players WHERE level > 10', h:'DISTINCT + WHERE', n:2},
  {q:'Muestra <b>DISTINCT level</b> de warriors ORDER BY <b>level ASC</b>. Tipea:', r:'SELECT DISTINCT level FROM warriors ORDER BY level ASC', h:'DISTINCT + ORDER BY', n:2},
  {q:'Muestra <b>DISTINCT guild</b> de players ORDER BY <b>guild ASC</b>. Tipea:', r:'SELECT DISTINCT guild FROM players ORDER BY guild ASC', h:'DISTINCT + ORDER BY', n:2},
  {q:'Muestra <b>DISTINCT guild, level</b> de players. Tipea:', r:'SELECT DISTINCT guild, level FROM players', h:'DISTINCT quita la combinación repetida', n:2},
  {q:'Muestra <b>DISTINCT guild_id, level</b> de warriors. Tipea:', r:'SELECT DISTINCT guild_id, level FROM warriors', h:'DISTINCT a, b', n:2},
  {q:'Muestra <b>DISTINCT nickname, level</b> de players. Tipea:', r:'SELECT DISTINCT nickname, level FROM players', h:'DISTINCT a, b', n:2},
  {q:'Cuenta <b>guild distintos</b> de players donde <b>level > 10</b>. Tipea:', r:'SELECT COUNT(DISTINCT guild) FROM players WHERE level > 10', h:'COUNT DISTINCT + WHERE', n:3},
  {q:'Muestra <b>DISTINCT guild</b> de players donde <b>guild IS NOT NULL</b> ORDER BY <b>guild ASC</b>. Tipea:', r:'SELECT DISTINCT guild FROM players WHERE guild IS NOT NULL ORDER BY guild ASC', h:'DISTINCT + WHERE + ORDER BY', n:3},
  {q:'Muestra <b>DISTINCT guild_id</b> de warriors donde <b>power > 50 AND level > 10</b>. Tipea:', r:'SELECT DISTINCT guild_id FROM warriors WHERE power > 50 AND level > 10', h:'DISTINCT + AND', n:3},
  {q:'Muestra <b>DISTINCT player_id</b> de matches donde <b>score > 100</b> ORDER BY <b>player_id ASC</b>. Tipea:', r:'SELECT DISTINCT player_id FROM matches WHERE score > 100 ORDER BY player_id ASC', h:'DISTINCT + WHERE + ORDER BY', n:3},
  {q:'Muestra <b>DISTINCT guild, level</b> de players donde <b>level >= 15</b> ORDER BY <b>level DESC</b>. Tipea:', r:'SELECT DISTINCT guild, level FROM players WHERE level >= 15 ORDER BY level DESC', h:'Todo junto', n:3},
  {q:'Cuenta <b>nickname distintos</b> de warriors donde <b>guild_id = 1</b>. Tipea:', r:'SELECT COUNT(DISTINCT nickname) FROM warriors WHERE guild_id = 1', h:'COUNT DISTINCT + WHERE', n:3},
  {q:'Muestra <b>DISTINCT mentor_id</b> de assassins donde <b>mentor_id IS NOT NULL</b>. Tipea:', r:'SELECT DISTINCT mentor_id FROM assassins WHERE mentor_id IS NOT NULL', h:'DISTINCT + IS NOT NULL', n:3},
  {q:'Muestra <b>DISTINCT level</b> de champions ORDER BY <b>level DESC</b> LIMIT <b>2</b>. Tipea:', r:'SELECT DISTINCT level FROM champions ORDER BY level DESC LIMIT 2', h:'DISTINCT + ORDER BY + LIMIT', n:3},
  {q:'Muestra <b>DISTINCT guild AS gremio</b> de players donde <b>guild IS NOT NULL</b>. Tipea:', r:'SELECT DISTINCT guild AS gremio FROM players WHERE guild IS NOT NULL', h:'DISTINCT + AS', n:3},
  {q:'BOSS: Muestra <b>DISTINCT guild</b> de players donde <b>level > 10 AND guild IS NOT NULL</b> ORDER BY <b>guild ASC</b>. Tipea:', r:'SELECT DISTINCT guild FROM players WHERE level > 10 AND guild IS NOT NULL ORDER BY guild ASC', h:'BOSS distinct', n:3}
],
where: [
  {q:'TEORÍA 1/10 - ¿Qué hace WHERE?', r:'Filtra filas, solo trae lo que cumple la condición', h:'WHERE = filtro'},
  {q:'TEORÍA 2/10 - ¿Para qué sirve WHERE?', r:'Para traer solo lo que te interesa, no toda la tabla', h:'Filtrar'},
  {q:'TEORÍA 3/10 - ¿Cómo es la estructura de WHERE?', r:'SELECT * FROM tabla WHERE condición', h:'SELECT - FROM - WHERE'},
  {q:'TEORÍA 4/10 - ¿Qué significa level > 10?', r:'Solo level mayor a 10', h:'> = mayor'},
  {q:'TEORÍA 5/10 - ¿Qué significa level = 20?', r:'Solo level igual a 20', h:'= = igual'},
  {q:'TEORÍA 6/10 - ¿Cuál línea está CORRECTA?', r:'SELECT * FROM players WHERE level > 10;', h:'WHERE después de FROM'},
  {q:'TEORÍA 7/10 - ¿Cuál línea está INCORRECTA?', r:'SELECT * WHERE level > 10 FROM players;', h:'WHERE va después de FROM, no antes'},
  {q:'TEORÍA 8/10 - ¿Cuál línea está CORRECTA con texto?', r:"SELECT * FROM players WHERE guild = 'Nova';", h:"Texto con comillas ' '"},
  {q:'TEORÍA 9/10 - ¿Cuál línea está INCORRECTA?', r:'SELECT * FROM players WHERE guild = Nova;', h:'Al texto le faltan comillas'},
  {q:'TEORÍA 10/10 - ¿Cuál línea está CORRECTA para sin dato?', r:'SELECT * FROM players WHERE level IS NULL;', h:'IS NULL, no = NULL'},
  {q:'Muestra players donde <b>level > 10</b>. Tipea:', r:'SELECT * FROM players WHERE level > 10', h:'Usa WHERE', n:1},
  {q:'Muestra players donde <b>level < 10</b>. Tipea:', r:'SELECT * FROM players WHERE level < 10', h:'Usa WHERE', n:1},
  {q:'Muestra players donde <b>level = 20</b>. Tipea:', r:'SELECT * FROM players WHERE level = 20', h:'Usa WHERE', n:1},
  {q:'Muestra players donde <b>level >= 18</b>. Tipea:', r:'SELECT * FROM players WHERE level >= 18', h:'Usa WHERE', n:1},
  {q:'Muestra players donde <b>level <= 12</b>. Tipea:', r:'SELECT * FROM players WHERE level <= 12', h:'Usa WHERE', n:1},
  {q:'Muestra players donde <b>level > 18</b>. Tipea:', r:'SELECT * FROM players WHERE level > 18', h:'Usa WHERE', n:1},
  {q:'Muestra warriors donde <b>power > 50</b>. Tipea:', r:'SELECT * FROM warriors WHERE power > 50', h:'Usa WHERE', n:1},
  {q:'Muestra warriors donde <b>power < 70</b>. Tipea:', r:'SELECT * FROM warriors WHERE power < 70', h:'Usa WHERE', n:1},
  {q:"Muestra players donde <b>guild = 'Nova'</b>. Tipea:", r:"SELECT * FROM players WHERE guild = 'Nova'", h:"WHERE columna = 'texto'", n:1},
  {q:"Muestra players donde <b>guild = 'Rex'</b>. Tipea:", r:"SELECT * FROM players WHERE guild = 'Rex'", h:"WHERE columna = 'texto'", n:1},
  {q:'Muestra players donde <b>level IS NOT NULL</b>. Tipea:', r:'SELECT * FROM players WHERE level IS NOT NULL', h:'IS NOT NULL', n:1},
  {q:'Muestra players donde <b>level IS NULL</b>. Tipea:', r:'SELECT * FROM players WHERE level IS NULL', h:'IS NULL', n:1},
  {q:'Muestra players donde <b>guild IS NULL</b>. Tipea:', r:'SELECT * FROM players WHERE guild IS NULL', h:'IS NULL', n:1},
  {q:'Muestra players donde <b>nickname IS NULL</b>. Tipea:', r:'SELECT * FROM players WHERE nickname IS NULL', h:'IS NULL', n:1},
  {q:'Muestra matches donde <b>score > 150</b>. Tipea:', r:'SELECT * FROM matches WHERE score > 150', h:'Usa WHERE', n:1},
  {q:'Muestra <b>nickname</b> de players donde <b>level > 10</b>. Tipea:', r:'SELECT nickname FROM players WHERE level > 10', h:'SELECT columna WHERE', n:2},
  {q:'Muestra <b>nickname, level</b> de players donde <b>level >= 20</b>. Tipea:', r:'SELECT nickname, level FROM players WHERE level >= 20', h:'SELECT a, b WHERE', n:2},
  {q:"Muestra <b>nickname, guild</b> de players donde <b>guild = 'Nova'</b>. Tipea:", r:"SELECT nickname, guild FROM players WHERE guild = 'Nova'", h:'SELECT a, b WHERE', n:2},
  {q:'Muestra <b>nickname, power</b> de warriors donde <b>power > 80</b>. Tipea:', r:'SELECT nickname, power FROM warriors WHERE power > 80', h:'SELECT a, b WHERE', n:2},
  {q:'Muestra players donde <b>level <> 20</b>. Tipea:', r:'SELECT * FROM players WHERE level <> 20', h:'<> es distinto', n:2},
  {q:"Muestra players donde <b>guild <> 'Nova'</b>. Tipea:", r:"SELECT * FROM players WHERE guild <> 'Nova'", h:'<> es distinto', n:2},
  {q:'Muestra players donde <b>guild_id = 1</b>. Tipea:', r:'SELECT * FROM players WHERE guild_id = 1', h:'Usa WHERE', n:2},
  {q:'Muestra warriors donde <b>guild_id = 2</b>. Tipea:', r:'SELECT * FROM warriors WHERE guild_id = 2', h:'Usa WHERE', n:2},
  {q:'Muestra assassins donde <b>mentor_id = 1</b>. Tipea:', r:'SELECT * FROM assassins WHERE mentor_id = 1', h:'Usa WHERE', n:2},
  {q:'Muestra assassins donde <b>mentor_id IS NULL</b>. Tipea:', r:'SELECT * FROM assassins WHERE mentor_id IS NULL', h:'IS NULL', n:2},
  {q:'Muestra matches donde <b>player_id = 1</b>. Tipea:', r:'SELECT * FROM matches WHERE player_id = 1', h:'Usa WHERE', n:2},
  {q:"Muestra players donde <b>created_at > '2024-06-01'</b>. Tipea:", r:"SELECT * FROM players WHERE created_at > '2024-06-01'", h:'Fecha como texto con comillas', n:2},
  {q:"Muestra matches donde <b>fecha >= '2024-06-01'</b>. Tipea:", r:"SELECT * FROM matches WHERE fecha >= '2024-06-01'", h:'Fecha como texto con comillas', n:2},
  {q:'Muestra <b>DISTINCT guild</b> de players donde <b>level > 15</b>. Tipea:', r:'SELECT DISTINCT guild FROM players WHERE level > 15', h:'DISTINCT + WHERE', n:3},
  {q:'Muestra <b>nickname, level</b> de players donde <b>level > 10</b> ORDER BY <b>level DESC</b>. Tipea:', r:'SELECT nickname, level FROM players WHERE level > 10 ORDER BY level DESC', h:'WHERE + ORDER BY', n:3},
  {q:'Muestra <b>nickname, power</b> de warriors donde <b>power >= 80</b> ORDER BY <b>power DESC</b> LIMIT <b>3</b>. Tipea:', r:'SELECT nickname, power FROM warriors WHERE power >= 80 ORDER BY power DESC LIMIT 3', h:'WHERE + ORDER BY + LIMIT', n:3},
  {q:"Muestra <b>nickname</b> de players donde <b>guild = 'Nova'</b> ORDER BY <b>nickname ASC</b>. Tipea:", r:"SELECT nickname FROM players WHERE guild = 'Nova' ORDER BY nickname ASC", h:'WHERE + ORDER BY', n:3},
  {q:'Cuenta players donde <b>level > 10</b>. Tipea:', r:'SELECT COUNT(*) FROM players WHERE level > 10', h:'COUNT + WHERE', n:3},
  {q:"Cuenta players donde <b>guild = 'Nova'</b>. Tipea:", r:"SELECT COUNT(*) FROM players WHERE guild = 'Nova'", h:'COUNT + WHERE', n:3},
  {q:'Muestra <b>player_id, score</b> de matches donde <b>score > 100</b> ORDER BY <b>score DESC</b>. Tipea:', r:'SELECT player_id, score FROM matches WHERE score > 100 ORDER BY score DESC', h:'WHERE + ORDER BY', n:3},
  {q:'Muestra gods donde <b>level >= 95</b>. Tipea:', r:'SELECT * FROM gods WHERE level >= 95', h:'Usa WHERE', n:3},
  {q:'Muestra champions donde <b>level = 25</b>. Tipea:', r:'SELECT * FROM champions WHERE level = 25', h:'Usa WHERE', n:3},
  {q:"BOSS: Muestra <b>nickname, level, guild</b> de players donde <b>guild IS NOT NULL</b> ORDER BY <b>level DESC</b> LIMIT <b>5</b>. Tipea:", r:'SELECT nickname, level, guild FROM players WHERE guild IS NOT NULL ORDER BY level DESC LIMIT 5', h:'BOSS where', n:3}
],
combo: [
  {q:'TEORÍA 1/10 - ¿Qué es AND?', r:'Las dos condiciones deben cumplirse', h:'AND = y, las dos'},
  {q:'TEORÍA 2/10 - ¿Qué es OR?', r:'Con que una se cumpla, ya pasa', h:'OR = o, con una basta'},
  {q:'TEORÍA 3/10 - ¿Qué es NOT?', r:'Lo contrario, niega la condición', h:'NOT = no'},
  {q:'TEORÍA 4/10 - Si pides level > 10 AND guild = Nova, ¿qué traes?', r:'Solo los que tienen level > 10 Y son Nova', h:'Las dos juntas'},
  {q:'TEORÍA 5/10 - ¿Cómo es la estructura de AND?', r:'WHERE condición1 AND condición2', h:'WHERE - AND'},
  {q:'TEORÍA 6/10 - ¿Cuál línea está CORRECTA?', r:"SELECT * FROM players WHERE level > 10 AND guild = 'Nova';", h:'AND con las dos'},
  {q:'TEORÍA 7/10 - ¿Cuál línea está INCORRECTA?', r:'SELECT * FROM players WHERE level > 10 AND;', h:'Después de AND falta otra condición'},
  {q:'TEORÍA 8/10 - ¿Cuál línea está CORRECTA con OR?', r:"SELECT * FROM players WHERE guild = 'Nova' OR guild = 'Rex';", h:'OR con dos guilds'},
  {q:'TEORÍA 9/10 - ¿Cuál línea está CORRECTA con NOT?', r:'SELECT * FROM players WHERE NOT level > 10;', h:'NOT niega'},
  {q:'TEORÍA 10/10 - ¿Cuál línea está INCORRECTA?', r:"SELECT * FROM players WHERE level > 10 OR;", h:'Después de OR falta otra condición'},
  {q:"Muestra players donde <b>level > 10 AND guild = 'Nova'</b>. Tipea:", r:"SELECT * FROM players WHERE level > 10 AND guild = 'Nova'", h:'Usa AND', n:1},
  {q:'Muestra players donde <b>level > 10 AND level < 20</b>. Tipea:', r:'SELECT * FROM players WHERE level > 10 AND level < 20', h:'Usa AND', n:1},
  {q:"Muestra players donde <b>guild = 'Nova' OR guild = 'Rex'</b>. Tipea:", r:"SELECT * FROM players WHERE guild = 'Nova' OR guild = 'Rex'", h:'Usa OR', n:1},
  {q:'Muestra players donde <b>level > 20 OR level < 10</b>. Tipea:', r:'SELECT * FROM players WHERE level > 20 OR level < 10', h:'Usa OR', n:1},
  {q:'Muestra players donde <b>NOT level > 10</b>. Tipea:', r:'SELECT * FROM players WHERE NOT level > 10', h:'Usa NOT', n:1},
  {q:"Muestra players donde <b>NOT guild = 'Nova'</b>. Tipea:", r:"SELECT * FROM players WHERE NOT guild = 'Nova'", h:'Usa NOT', n:1},
  {q:'Muestra warriors donde <b>power > 50 AND level > 10</b>. Tipea:', r:'SELECT * FROM warriors WHERE power > 50 AND level > 10', h:'Usa AND', n:1},
  {q:"Muestra players donde <b>level > 18 AND guild = 'Nova'</b>. Tipea:", r:"SELECT * FROM players WHERE level > 18 AND guild = 'Nova'", h:'Usa AND', n:1},
  {q:'Muestra players donde <b>level >= 15 AND level <= 22</b>. Tipea:', r:'SELECT * FROM players WHERE level >= 15 AND level <= 22', h:'Rango con AND', n:1},
  {q:'Muestra matches donde <b>score > 100 AND player_id = 1</b>. Tipea:', r:'SELECT * FROM matches WHERE score > 100 AND player_id = 1', h:'Usa AND', n:1},
  {q:'Muestra assassins donde <b>mentor_id = 1 AND level > 10</b>. Tipea:', r:'SELECT * FROM assassins WHERE mentor_id = 1 AND level > 10', h:'Usa AND', n:1},
  {q:'Muestra players donde <b>guild_id = 1 OR guild_id = 2</b>. Tipea:', r:'SELECT * FROM players WHERE guild_id = 1 OR guild_id = 2', h:'Usa OR', n:1},
  {q:'Muestra <b>nickname, level</b> de players donde <b>level > 10 AND guild IS NOT NULL</b>. Tipea:', r:'SELECT nickname, level FROM players WHERE level > 10 AND guild IS NOT NULL', h:'AND + IS NOT NULL', n:2},
  {q:"Muestra <b>nickname</b> de players donde <b>guild = 'Nova' OR guild = 'Kai'</b>. Tipea:", r:"SELECT nickname FROM players WHERE guild = 'Nova' OR guild = 'Kai'", h:'OR con texto', n:2},
  {q:'Muestra warriors donde <b>power >= 80 AND guild_id = 1</b>. Tipea:', r:'SELECT * FROM warriors WHERE power >= 80 AND guild_id = 1', h:'Usa AND', n:2},
  {q:'Muestra players donde <b>level > 10 AND nickname IS NOT NULL</b>. Tipea:', r:'SELECT * FROM players WHERE level > 10 AND nickname IS NOT NULL', h:'AND + IS NOT NULL', n:2},
  {q:"Muestra players donde <b>created_at >= '2024-01-01' AND created_at < '2024-07-01'</b>. Tipea:", r:"SELECT * FROM players WHERE created_at >= '2024-01-01' AND created_at < '2024-07-01'", h:'Rango de fechas con AND', n:2},
  {q:'Muestra matches donde <b>score >= 100 AND score <= 200</b>. Tipea:', r:'SELECT * FROM matches WHERE score >= 100 AND score <= 200', h:'Rango con AND', n:2},
  {q:'Muestra players donde <b>NOT guild IS NULL</b>. Tipea:', r:'SELECT * FROM players WHERE NOT guild IS NULL', h:'NOT + IS NULL', n:2},
  {q:'Muestra assassins donde <b>level > 15 OR mentor_id IS NULL</b>. Tipea:', r:'SELECT * FROM assassins WHERE level > 15 OR mentor_id IS NULL', h:'OR + IS NULL', n:2},
  {q:'Muestra <b>DISTINCT guild</b> de players donde <b>level > 10 AND guild IS NOT NULL</b>. Tipea:', r:'SELECT DISTINCT guild FROM players WHERE level > 10 AND guild IS NOT NULL', h:'DISTINCT + AND', n:2},
  {q:'Cuenta players donde <b>level > 10 AND guild IS NOT NULL</b>. Tipea:', r:'SELECT COUNT(*) FROM players WHERE level > 10 AND guild IS NOT NULL', h:'COUNT + AND', n:2},
  {q:"Muestra players donde <b>(guild = 'Nova' OR guild = 'Rex') AND level > 15</b>. Tipea:", r:"SELECT * FROM players WHERE (guild = 'Nova' OR guild = 'Rex') AND level > 15", h:'Paréntesis agrupa el OR', n:3},
  {q:'Muestra players donde <b>level > 10 AND (guild_id = 1 OR guild_id = 2)</b>. Tipea:', r:'SELECT * FROM players WHERE level > 10 AND (guild_id = 1 OR guild_id = 2)', h:'Paréntesis agrupa el OR', n:3},
  {q:"Muestra <b>nickname, level</b> de players donde <b>level >= 18 AND guild = 'Nova'</b> ORDER BY <b>level DESC</b>. Tipea:", r:"SELECT nickname, level FROM players WHERE level >= 18 AND guild = 'Nova' ORDER BY level DESC", h:'AND + ORDER BY', n:3},
  {q:'Muestra <b>nickname, power</b> de warriors donde <b>power > 50 AND level > 10</b> ORDER BY <b>power DESC</b> LIMIT <b>3</b>. Tipea:', r:'SELECT nickname, power FROM warriors WHERE power > 50 AND level > 10 ORDER BY power DESC LIMIT 3', h:'AND + ORDER BY + LIMIT', n:3},
  {q:"Muestra players donde <b>level > 10 AND nickname LIKE 'N%'</b>. Tipea:", r:"SELECT * FROM players WHERE level > 10 AND nickname LIKE 'N%'", h:'AND + LIKE', n:3},
  {q:"Muestra players donde <b>level > 10 AND guild IN ('Nova', 'Rex')</b>. Tipea:", r:"SELECT * FROM players WHERE level > 10 AND guild IN ('Nova', 'Rex')", h:'AND + IN', n:3},
  {q:'Muestra players donde <b>level BETWEEN 10 AND 20 AND guild IS NOT NULL</b>. Tipea:', r:'SELECT * FROM players WHERE level BETWEEN 10 AND 20 AND guild IS NOT NULL', h:'BETWEEN + AND', n:3},
  {q:'Muestra matches donde <b>score > 100 AND fecha >= \'2024-03-01\'</b> ORDER BY <b>score DESC</b>. Tipea:', r:"SELECT * FROM matches WHERE score > 100 AND fecha >= '2024-03-01' ORDER BY score DESC", h:'AND + ORDER BY', n:3},
  {q:"Cuenta players donde <b>guild = 'Nova' OR guild = 'Rex'</b>. Tipea:", r:"SELECT COUNT(*) FROM players WHERE guild = 'Nova' OR guild = 'Rex'", h:'COUNT + OR', n:3},
  {q:"BOSS: Muestra <b>nickname, level, guild</b> de players donde <b>(guild = 'Nova' OR guild = 'Rex') AND level >= 15 AND nickname IS NOT NULL</b> ORDER BY <b>level DESC</b> LIMIT <b>5</b>. Tipea:", r:"SELECT nickname, level, guild FROM players WHERE (guild = 'Nova' OR guild = 'Rex') AND level >= 15 AND nickname IS NOT NULL ORDER BY level DESC LIMIT 5", h:'BOSS combo', n:3}
],
paren: [
  {q:'TEORÍA 1/10 - ¿Para qué sirven los paréntesis ()?', r:'Para agrupar, lo de adentro se hace primero', h:'() = primero'},
  {q:'TEORÍA 2/10 - Sin paréntesis, ¿quién gana, AND o OR?', r:'AND gana a OR y te puede dar mal el resultado', h:'Sin () te equivocas'},
  {q:'TEORÍA 3/10 - ¿Cómo es la estructura con paréntesis?', r:'WHERE (condición OR condición) AND condición', h:'() agrupa'},
  {q:'TEORÍA 4/10 - ¿Qué hace (level > 10 OR level < 3) AND guild = Nova?', r:'Primero lo del paréntesis, luego lo de Nova', h:'Primero ()'},
  {q:'TEORÍA 5/10 - ¿Qué hace NOT (level > 10 AND guild = Nova)?', r:'Lo contrario de todo lo del paréntesis', h:'NOT + ()'},
  {q:'TEORÍA 6/10 - ¿Cuál línea está CORRECTA?', r:"SELECT * FROM players WHERE (level > 10 OR level < 3) AND guild = 'Nova';", h:'() bien puesto'},
  {q:'TEORÍA 7/10 - ¿Cuál línea está INCORRECTA?', r:"SELECT * FROM players WHERE level > 10 OR level < 3 AND guild = 'Nova';", h:'Sin () AND gana y cambia el resultado'},
  {q:'TEORÍA 8/10 - ¿Cuál línea está CORRECTA?', r:"SELECT * FROM players WHERE level > 10 AND (guild = 'Nova' OR guild = 'Rex');", h:'AND + ()'},
  {q:'TEORÍA 9/10 - ¿Cuál línea está CORRECTA con NOT?', r:"SELECT * FROM players WHERE NOT (level > 10 AND guild = 'Nova');", h:'NOT + ()'},
  {q:'TEORÍA 10/10 - ¿Cuál línea está INCORRECTA?', r:'SELECT * FROM players WHERE (level > 10;', h:'Falta cerrar el paréntesis'},
  {q:"Muestra players donde <b>(level > 10 OR level < 10) AND guild = 'Nova'</b>. Tipea:", r:"SELECT * FROM players WHERE (level > 10 OR level < 10) AND guild = 'Nova'", h:'Usa paréntesis', n:1},
  {q:"Muestra players donde <b>level > 10 AND (guild = 'Nova' OR guild = 'Rex')</b>. Tipea:", r:"SELECT * FROM players WHERE level > 10 AND (guild = 'Nova' OR guild = 'Rex')", h:'Usa paréntesis', n:1},
  {q:"Muestra players donde <b>(guild = 'Nova' OR guild = 'Kai') AND level > 10</b>. Tipea:", r:"SELECT * FROM players WHERE (guild = 'Nova' OR guild = 'Kai') AND level > 10", h:'Usa paréntesis', n:1},
  {q:'Muestra players donde <b>(level > 18 OR level < 10) AND guild_id = 1</b>. Tipea:', r:'SELECT * FROM players WHERE (level > 18 OR level < 10) AND guild_id = 1', h:'Usa paréntesis', n:1},
  {q:'Muestra warriors donde <b>(power > 50 OR power < 60) AND level > 5</b>. Tipea:', r:'SELECT * FROM warriors WHERE (power > 50 OR power < 60) AND level > 5', h:'Usa paréntesis', n:1},
  {q:'Muestra players donde <b>((level > 10))</b>. Tipea:', r:'SELECT * FROM players WHERE ((level > 10))', h:'Doble paréntesis', n:1},
  {q:'Muestra players donde <b>(level >= 15 AND level <= 22)</b>. Tipea:', r:'SELECT * FROM players WHERE (level >= 15 AND level <= 22)', h:'Paréntesis con AND', n:1},
  {q:'Muestra players donde <b>(guild_id = 1 OR guild_id = 2) AND level >= 12</b>. Tipea:', r:'SELECT * FROM players WHERE (guild_id = 1 OR guild_id = 2) AND level >= 12', h:'Usa paréntesis', n:1},
  {q:'Muestra assassins donde <b>(mentor_id = 1 OR mentor_id = 4) AND level > 10</b>. Tipea:', r:'SELECT * FROM assassins WHERE (mentor_id = 1 OR mentor_id = 4) AND level > 10', h:'Usa paréntesis', n:1},
  {q:'Muestra matches donde <b>(player_id = 1 OR player_id = 4) AND score > 100</b>. Tipea:', r:'SELECT * FROM matches WHERE (player_id = 1 OR player_id = 4) AND score > 100', h:'Usa paréntesis', n:1},
  {q:"Muestra players donde <b>NOT (level > 10 AND guild = 'Nova')</b>. Tipea:", r:"SELECT * FROM players WHERE NOT (level > 10 AND guild = 'Nova')", h:'NOT + paréntesis', n:2},
  {q:"Muestra players donde <b>(level > 10 AND guild = 'Nova') OR level = 25</b>. Tipea:", r:"SELECT * FROM players WHERE (level > 10 AND guild = 'Nova') OR level = 25", h:'Usa paréntesis', n:2},
  {q:"Muestra <b>nickname, level</b> de players donde <b>(guild = 'Nova' OR guild = 'Rex') AND level >= 15</b>. Tipea:", r:"SELECT nickname, level FROM players WHERE (guild = 'Nova' OR guild = 'Rex') AND level >= 15", h:'Columnas + paréntesis', n:2},
  {q:'Muestra warriors donde <b>power > 50 AND (guild_id = 1 OR guild_id = 2)</b>. Tipea:', r:'SELECT * FROM warriors WHERE power > 50 AND (guild_id = 1 OR guild_id = 2)', h:'Usa paréntesis', n:2},
  {q:'Muestra players donde <b>NOT (guild_id = 2 OR guild_id = 3)</b>. Tipea:', r:'SELECT * FROM players WHERE NOT (guild_id = 2 OR guild_id = 3)', h:'NOT + paréntesis', n:2},
  {q:'Muestra players donde <b>(level < 10 OR level > 20) AND nickname IS NOT NULL</b>. Tipea:', r:'SELECT * FROM players WHERE (level < 10 OR level > 20) AND nickname IS NOT NULL', h:'Paréntesis + IS NOT NULL', n:2},
  {q:'Muestra <b>DISTINCT guild</b> de players donde <b>(level > 15 OR guild_id = 3) AND guild IS NOT NULL</b>. Tipea:', r:'SELECT DISTINCT guild FROM players WHERE (level > 15 OR guild_id = 3) AND guild IS NOT NULL', h:'DISTINCT + paréntesis', n:2},
  {q:'Cuenta players donde <b>(guild_id = 1 OR guild_id = 2) AND level > 10</b>. Tipea:', r:'SELECT COUNT(*) FROM players WHERE (guild_id = 1 OR guild_id = 2) AND level > 10', h:'COUNT + paréntesis', n:2},
  {q:"Muestra players donde <b>(created_at >= '2024-06-01' OR guild = 'Kai') AND level > 10</b>. Tipea:", r:"SELECT * FROM players WHERE (created_at >= '2024-06-01' OR guild = 'Kai') AND level > 10", h:'Fecha + paréntesis', n:2},
  {q:'Muestra assassins donde <b>(level > 15 OR guild_id = 1) AND mentor_id IS NOT NULL</b>. Tipea:', r:'SELECT * FROM assassins WHERE (level > 15 OR guild_id = 1) AND mentor_id IS NOT NULL', h:'Paréntesis + IS NOT NULL', n:2},
  {q:"Muestra players donde <b>(nickname LIKE 'N%' OR nickname LIKE 'R%') AND level > 10</b>. Tipea:", r:"SELECT * FROM players WHERE (nickname LIKE 'N%' OR nickname LIKE 'R%') AND level > 10", h:'Paréntesis + LIKE', n:3},
  {q:'Muestra players donde <b>(level BETWEEN 10 AND 20) OR level = 25</b>. Tipea:', r:'SELECT * FROM players WHERE (level BETWEEN 10 AND 20) OR level = 25', h:'Paréntesis + BETWEEN', n:3},
  {q:"Muestra players donde <b>(level IN (10, 20)) AND guild = 'Nova'</b>. Tipea:", r:"SELECT * FROM players WHERE (level IN (10, 20)) AND guild = 'Nova'", h:'Paréntesis + IN', n:3},
  {q:"Muestra players donde <b>((guild = 'Nova' OR guild = 'Rex') AND level > 10) OR level = 25</b>. Tipea:", r:"SELECT * FROM players WHERE ((guild = 'Nova' OR guild = 'Rex') AND level > 10) OR level = 25", h:'Paréntesis anidado', n:3},
  {q:'Muestra warriors donde <b>(power >= 80 AND level > 10) OR (power < 60 AND guild_id = 3)</b>. Tipea:', r:'SELECT * FROM warriors WHERE (power >= 80 AND level > 10) OR (power < 60 AND guild_id = 3)', h:'Dos paréntesis con OR', n:3},
  {q:"Muestra <b>nickname, level, guild</b> de players donde <b>(level >= 18 OR guild = 'Kai') AND nickname IS NOT NULL</b> ORDER BY <b>level DESC</b>. Tipea:", r:"SELECT nickname, level, guild FROM players WHERE (level >= 18 OR guild = 'Kai') AND nickname IS NOT NULL ORDER BY level DESC", h:'Paréntesis + ORDER BY', n:3},
  {q:'Muestra matches donde <b>(score > 150 OR player_id = 1) AND fecha >= \'2024-03-01\'</b> ORDER BY <b>score DESC</b> LIMIT <b>5</b>. Tipea:', r:"SELECT * FROM matches WHERE (score > 150 OR player_id = 1) AND fecha >= '2024-03-01' ORDER BY score DESC LIMIT 5", h:'Paréntesis + ORDER BY + LIMIT', n:3},
  {q:"Muestra players donde <b>NOT ((guild = 'Nova' OR guild = 'Rex') AND level < 15)</b>. Tipea:", r:"SELECT * FROM players WHERE NOT ((guild = 'Nova' OR guild = 'Rex') AND level < 15)", h:'NOT + paréntesis anidado', n:3},
  {q:'Muestra assassins donde <b>(mentor_id = 1 AND level > 10) OR (mentor_id = 4 AND level > 15)</b>. Tipea:', r:'SELECT * FROM assassins WHERE (mentor_id = 1 AND level > 10) OR (mentor_id = 4 AND level > 15)', h:'Dos paréntesis con OR', n:3},
  {q:"BOSS: Muestra <b>nickname, level, guild</b> de players donde <b>((guild = 'Nova' OR guild = 'Rex') AND level >= 15) OR (guild = 'Kai' AND level > 20)</b> ORDER BY <b>level DESC</b> LIMIT <b>5</b>. Tipea:", r:"SELECT nickname, level, guild FROM players WHERE ((guild = 'Nova' OR guild = 'Rex') AND level >= 15) OR (guild = 'Kai' AND level > 20) ORDER BY level DESC LIMIT 5", h:'BOSS paréntesis', n:3}
],
in: [
  {q:'TEORÍA 1/10 - ¿Qué hace IN?', r:'Pregunta si está en una lista', h:'IN = en la lista'},
  {q:'TEORÍA 2/10 - ¿Para qué sirve IN?', r:'Para no poner OR OR OR muchas veces', h:'Más corto que OR'},
  {q:'TEORÍA 3/10 - ¿Qué hace NOT IN?', r:'Que NO esté en la lista', h:'NOT IN = fuera de la lista'},
  {q:'TEORÍA 4/10 - ¿Cómo es la estructura de IN?', r:'WHERE columna IN (valor1, valor2)', h:'IN + paréntesis + lista'},
  {q:'TEORÍA 5/10 - Si pides guild IN (Nova, Rex), ¿qué traes?', r:'Solo los que son Nova o Rex', h:'Los de la lista'},
  {q:'TEORÍA 6/10 - ¿Cuál línea está CORRECTA?', r:"SELECT * FROM players WHERE nickname IN ('Nova', 'Rex');", h:'IN con lista'},
  {q:'TEORÍA 7/10 - ¿Cuál línea está INCORRECTA?', r:"SELECT * FROM players WHERE nickname IN Nova, Rex;", h:'A la lista le faltan paréntesis'},
  {q:'TEORÍA 8/10 - ¿Cuál línea está CORRECTA con NOT IN?', r:"SELECT * FROM players WHERE nickname NOT IN ('Nova', 'Rex');", h:'NOT IN'},
  {q:'TEORÍA 9/10 - ¿Cuál línea está CORRECTA con números?', r:'SELECT * FROM players WHERE level IN (10, 20, 30);', h:'IN con números, sin comillas'},
  {q:'TEORÍA 10/10 - ¿Cuál línea está INCORRECTA?', r:"SELECT * FROM players WHERE nickname IN ('Nova' 'Rex');", h:'A la lista le falta la coma'},
  {q:"Muestra players donde <b>nickname IN ('Nova', 'Rex')</b>. Tipea:", r:"SELECT * FROM players WHERE nickname IN ('Nova', 'Rex')", h:'Usa IN', n:1},
  {q:"Muestra players donde <b>nickname NOT IN ('Nova', 'Rex')</b>. Tipea:", r:"SELECT * FROM players WHERE nickname NOT IN ('Nova', 'Rex')", h:'Usa NOT IN', n:1},
  {q:'Muestra players donde <b>level IN (10, 20, 25)</b>. Tipea:', r:'SELECT * FROM players WHERE level IN (10, 20, 25)', h:'Usa IN', n:1},
  {q:"Muestra players donde <b>guild IN ('Nova', 'Rex', 'Kai')</b>. Tipea:", r:"SELECT * FROM players WHERE guild IN ('Nova', 'Rex', 'Kai')", h:'Usa IN', n:1},
  {q:'Muestra players donde <b>guild_id IN (1, 3)</b>. Tipea:', r:'SELECT * FROM players WHERE guild_id IN (1, 3)', h:'IN con números', n:1},
  {q:'Muestra players donde <b>guild_id NOT IN (1)</b>. Tipea:', r:'SELECT * FROM players WHERE guild_id NOT IN (1)', h:'NOT IN con números', n:1},
  {q:'Muestra players donde <b>id IN (1, 2, 3)</b>. Tipea:', r:'SELECT * FROM players WHERE id IN (1, 2, 3)', h:'Usa IN', n:1},
  {q:'Muestra players donde <b>level IN (5, 8, 12)</b>. Tipea:', r:'SELECT * FROM players WHERE level IN (5, 8, 12)', h:'Usa IN', n:1},
  {q:"Muestra players donde <b>nickname IN ('Luna', 'Ana', 'Zoe')</b>. Tipea:", r:"SELECT * FROM players WHERE nickname IN ('Luna', 'Ana', 'Zoe')", h:'Usa IN', n:1},
  {q:"Muestra players donde <b>nickname NOT IN ('Luna', 'Ana')</b>. Tipea:", r:"SELECT * FROM players WHERE nickname NOT IN ('Luna', 'Ana')", h:'Usa NOT IN', n:1},
  {q:"Muestra players donde <b>guild NOT IN ('Nova')</b>. Tipea:", r:"SELECT * FROM players WHERE guild NOT IN ('Nova')", h:'Usa NOT IN', n:1},
  {q:'Muestra players donde <b>referido_id IN (1, 4)</b>. Tipea:', r:'SELECT * FROM players WHERE referido_id IN (1, 4)', h:'Usa IN', n:1},
  {q:"Muestra <b>nickname</b> de players donde <b>nickname IN ('Nova', 'Kai')</b>. Tipea:", r:"SELECT nickname FROM players WHERE nickname IN ('Nova', 'Kai')", h:'Usa IN', n:2},
  {q:"Muestra <b>nickname, level</b> de players donde <b>guild IN ('Nova', 'Kai')</b>. Tipea:", r:"SELECT nickname, level FROM players WHERE guild IN ('Nova', 'Kai')", h:'IN + columnas', n:2},
  {q:"Muestra players donde <b>nickname IN ('Nova', 'Rex') AND level > 10</b>. Tipea:", r:"SELECT * FROM players WHERE nickname IN ('Nova', 'Rex') AND level > 10", h:'IN + AND', n:2},
  {q:'Muestra players donde <b>guild_id IN (1, 2) AND level >= 12</b>. Tipea:', r:'SELECT * FROM players WHERE guild_id IN (1, 2) AND level >= 12', h:'IN + AND', n:2},
  {q:"Muestra players donde <b>guild IN ('Rex', 'Kai') OR level > 20</b>. Tipea:", r:"SELECT * FROM players WHERE guild IN ('Rex', 'Kai') OR level > 20", h:'IN + OR', n:2},
  {q:'Muestra players donde <b>NOT (guild_id IN (2, 3))</b>. Tipea:', r:'SELECT * FROM players WHERE NOT (guild_id IN (2, 3))', h:'NOT + IN', n:2},
  {q:'Muestra players donde <b>(guild_id IN (1, 3)) AND level > 10</b>. Tipea:', r:'SELECT * FROM players WHERE (guild_id IN (1, 3)) AND level > 10', h:'Paréntesis + IN', n:2},
  {q:'Muestra <b>DISTINCT guild</b> de players donde <b>level IN (18, 20, 22)</b>. Tipea:', r:'SELECT DISTINCT guild FROM players WHERE level IN (18, 20, 22)', h:'DISTINCT + IN', n:2},
  {q:'Muestra warriors donde <b>guild_id IN (1, 2)</b>. Tipea:', r:'SELECT * FROM warriors WHERE guild_id IN (1, 2)', h:'IN en warriors', n:2},
  {q:'Muestra warriors donde <b>power IN (80, 100, 110)</b>. Tipea:', r:'SELECT * FROM warriors WHERE power IN (80, 100, 110)', h:'Usa IN', n:2},
  {q:"Muestra warriors donde <b>nickname IN ('Tanque', 'Boss')</b>. Tipea:", r:"SELECT * FROM warriors WHERE nickname IN ('Tanque', 'Boss')", h:'Usa IN', n:2},
  {q:'Muestra assassins donde <b>mentor_id IN (1, 4)</b>. Tipea:', r:'SELECT * FROM assassins WHERE mentor_id IN (1, 4)', h:'Usa IN', n:2},
  {q:'Muestra assassins donde <b>guild_id IN (1, 2) AND level > 10</b>. Tipea:', r:'SELECT * FROM assassins WHERE guild_id IN (1, 2) AND level > 10', h:'IN + AND', n:2},
  {q:"Muestra gods donde <b>nickname IN ('Zeus', 'Hades')</b>. Tipea:", r:"SELECT * FROM gods WHERE nickname IN ('Zeus', 'Hades')", h:'IN en gods', n:2},
  {q:'Muestra gods donde <b>level IN (95, 99)</b>. Tipea:', r:'SELECT * FROM gods WHERE level IN (95, 99)', h:'Usa IN', n:2},
  {q:"Muestra champions donde <b>nickname NOT IN ('Nuevo')</b>. Tipea:", r:"SELECT * FROM champions WHERE nickname NOT IN ('Nuevo')", h:'Usa NOT IN', n:2},
  {q:'Muestra champions donde <b>level IN (20, 22, 25)</b>. Tipea:', r:'SELECT * FROM champions WHERE level IN (20, 22, 25)', h:'Usa IN', n:2},
  {q:"Muestra guilds donde <b>name IN ('Nova', 'Dragon', 'Vacio')</b>. Tipea:", r:"SELECT * FROM guilds WHERE name IN ('Nova', 'Dragon', 'Vacio')", h:'IN en guilds', n:2},
  {q:'Muestra guilds donde <b>id NOT IN (4, 5)</b>. Tipea:', r:'SELECT * FROM guilds WHERE id NOT IN (4, 5)', h:'Usa NOT IN', n:2},
  {q:'Muestra matches donde <b>player_id IN (1, 4)</b>. Tipea:', r:'SELECT * FROM matches WHERE player_id IN (1, 4)', h:'IN en matches', n:2},
  {q:'Muestra matches donde <b>score IN (100, 200)</b>. Tipea:', r:'SELECT * FROM matches WHERE score IN (100, 200)', h:'Usa IN', n:2},
  {q:"Muestra players donde <b>nickname IN ('Kai', 'Zoe') OR guild_id = 1</b>. Tipea:", r:"SELECT * FROM players WHERE nickname IN ('Kai', 'Zoe') OR guild_id = 1", h:'IN + OR', n:3},
  {q:'Muestra players donde <b>level NOT IN (5, 8) AND level IS NOT NULL</b>. Tipea:', r:'SELECT * FROM players WHERE level NOT IN (5, 8) AND level IS NOT NULL', h:'NOT IN + IS NOT NULL', n:3},
  {q:"Muestra <b>nickname</b> de players donde <b>guild NOT IN ('Nova', 'Rex')</b>. Tipea:", r:"SELECT nickname FROM players WHERE guild NOT IN ('Nova', 'Rex')", h:'NOT IN + columna', n:3},
  {q:'Muestra players donde <b>id IN (6, 7, 8) AND level < 20</b>. Tipea:', r:'SELECT * FROM players WHERE id IN (6, 7, 8) AND level < 20', h:'IN + AND', n:3},
  {q:"Muestra players donde <b>(nickname IN ('Ana', 'Luna')) OR (guild_id IN (2, 3))</b>. Tipea:", r:"SELECT * FROM players WHERE (nickname IN ('Ana', 'Luna')) OR (guild_id IN (2, 3))", h:'Paréntesis + IN + OR', n:3},
  {q:"Muestra <b>DISTINCT guild_id</b> de players donde <b>nickname IN ('Nuevo', 'Luna', 'Ana', 'Zoe')</b>. Tipea:", r:"SELECT DISTINCT guild_id FROM players WHERE nickname IN ('Nuevo', 'Luna', 'Ana', 'Zoe')", h:'DISTINCT + IN', n:3},
  {q:"BOSS: Muestra <b>nickname, level, guild</b> de players donde <b>guild IN ('Nova', 'Rex') AND nickname NOT IN ('Nuevo') AND level >= 15</b> ORDER BY <b>level DESC</b>. Tipea:", r:"SELECT nickname, level, guild FROM players WHERE guild IN ('Nova', 'Rex') AND nickname NOT IN ('Nuevo') AND level >= 15 ORDER BY level DESC", h:'BOSS in', n:3}
],
between: [
  {q:'TEORÍA 1/10 - ¿Qué hace BETWEEN?', r:'Trae lo que está entre dos valores, incluye los dos', h:'BETWEEN = entre'},
  {q:'TEORÍA 2/10 - Si pides BETWEEN 10 AND 20, ¿trae el 10 y el 20?', r:'Sí, los incluye a los dos', h:'Incluye extremos'},
  {q:'TEORÍA 3/10 - ¿Qué hace NOT BETWEEN?', r:'Trae lo que está fuera del rango', h:'NOT BETWEEN = fuera'},
  {q:'TEORÍA 4/10 - ¿Cómo es la estructura de BETWEEN?', r:'WHERE columna BETWEEN valor1 AND valor2', h:'BETWEEN - AND'},
  {q:'TEORÍA 5/10 - ¿Para qué sirve BETWEEN?', r:'Para pedir un rango sin poner >= y <=', h:'Rango fácil'},
  {q:'TEORÍA 6/10 - ¿Cuál línea está CORRECTA?', r:'SELECT * FROM players WHERE level BETWEEN 10 AND 20;', h:'BETWEEN + AND'},
  {q:'TEORÍA 7/10 - ¿Cuál línea está INCORRECTA?', r:'SELECT * FROM players WHERE level BETWEEN 10, 20;', h:'BETWEEN usa AND, no coma'},
  {q:'TEORÍA 8/10 - ¿Cuál línea está CORRECTA con NOT BETWEEN?', r:'SELECT * FROM players WHERE level NOT BETWEEN 10 AND 20;', h:'NOT BETWEEN'},
  {q:'TEORÍA 9/10 - ¿Cuál línea está CORRECTA con AND después?', r:"SELECT * FROM players WHERE level BETWEEN 10 AND 20 AND guild = 'Nova';", h:'BETWEEN + AND'},
  {q:'TEORÍA 10/10 - ¿Cuál línea está INCORRECTA?', r:'SELECT * FROM players WHERE level BETWEEN 20 AND 10;', h:'El primero debe ser menor que el segundo'},
  {q:'Muestra players donde <b>level BETWEEN 10 AND 20</b>. Tipea:', r:'SELECT * FROM players WHERE level BETWEEN 10 AND 20', h:'Usa BETWEEN', n:1},
  {q:'Muestra players donde <b>level NOT BETWEEN 10 AND 20</b>. Tipea:', r:'SELECT * FROM players WHERE level NOT BETWEEN 10 AND 20', h:'Usa NOT BETWEEN', n:1},
  {q:'Muestra warriors donde <b>power BETWEEN 50 AND 100</b>. Tipea:', r:'SELECT * FROM warriors WHERE power BETWEEN 50 AND 100', h:'Usa BETWEEN', n:1},
  {q:'Muestra players donde <b>level BETWEEN 5 AND 10</b>. Tipea:', r:'SELECT * FROM players WHERE level BETWEEN 5 AND 10', h:'Usa BETWEEN', n:1},
  {q:'Muestra players donde <b>level BETWEEN 15 AND 25</b>. Tipea:', r:'SELECT * FROM players WHERE level BETWEEN 15 AND 25', h:'Usa BETWEEN', n:1},
  {q:'Muestra players donde <b>level NOT BETWEEN 5 AND 15</b>. Tipea:', r:'SELECT * FROM players WHERE level NOT BETWEEN 5 AND 15', h:'Usa NOT BETWEEN', n:1},
  {q:'Muestra matches donde <b>score BETWEEN 100 AND 200</b>. Tipea:', r:'SELECT * FROM matches WHERE score BETWEEN 100 AND 200', h:'Usa BETWEEN', n:1},
  {q:'Muestra warriors donde <b>level BETWEEN 10 AND 20</b>. Tipea:', r:'SELECT * FROM warriors WHERE level BETWEEN 10 AND 20', h:'Usa BETWEEN', n:1},
  {q:'Muestra assassins donde <b>level BETWEEN 10 AND 20</b>. Tipea:', r:'SELECT * FROM assassins WHERE level BETWEEN 10 AND 20', h:'Usa BETWEEN', n:1},
  {q:'Muestra champions donde <b>level BETWEEN 20 AND 25</b>. Tipea:', r:'SELECT * FROM champions WHERE level BETWEEN 20 AND 25', h:'Usa BETWEEN', n:1},
  {q:'Muestra gods donde <b>level BETWEEN 90 AND 99</b>. Tipea:', r:'SELECT * FROM gods WHERE level BETWEEN 90 AND 99', h:'Usa BETWEEN', n:1},
  {q:"Muestra players donde <b>nickname BETWEEN 'A' AND 'M'</b>. Tipea:", r:"SELECT * FROM players WHERE nickname BETWEEN 'A' AND 'M'", h:'BETWEEN con texto', n:1},
  {q:"Muestra players donde <b>level BETWEEN 10 AND 20 AND guild = 'Nova'</b>. Tipea:", r:"SELECT * FROM players WHERE level BETWEEN 10 AND 20 AND guild = 'Nova'", h:'BETWEEN + AND', n:2},
  {q:'Muestra <b>nickname, level</b> de players donde <b>level BETWEEN 10 AND 20</b>. Tipea:', r:'SELECT nickname, level FROM players WHERE level BETWEEN 10 AND 20', h:'Columnas + BETWEEN', n:2},
  {q:'Muestra players donde <b>level BETWEEN 10 AND 20 ORDER BY level ASC</b>. Tipea:', r:'SELECT * FROM players WHERE level BETWEEN 10 AND 20 ORDER BY level ASC', h:'BETWEEN + ORDER BY', n:2},
  {q:'Cuenta players donde <b>level BETWEEN 10 AND 20</b>. Tipea:', r:'SELECT COUNT(*) FROM players WHERE level BETWEEN 10 AND 20', h:'COUNT + BETWEEN', n:2},
  {q:"Muestra players donde <b>created_at BETWEEN '2024-01-01' AND '2024-06-30'</b>. Tipea:", r:"SELECT * FROM players WHERE created_at BETWEEN '2024-01-01' AND '2024-06-30'", h:'BETWEEN con fechas', n:2},
  {q:"Muestra matches donde <b>fecha BETWEEN '2024-01-01' AND '2024-03-31'</b>. Tipea:", r:"SELECT * FROM matches WHERE fecha BETWEEN '2024-01-01' AND '2024-03-31'", h:'BETWEEN con fechas', n:2},
  {q:'Muestra warriors donde <b>power BETWEEN 70 AND 100 AND guild_id = 1</b>. Tipea:', r:'SELECT * FROM warriors WHERE power BETWEEN 70 AND 100 AND guild_id = 1', h:'BETWEEN + AND', n:2},
  {q:'Muestra <b>DISTINCT guild</b> de players donde <b>level BETWEEN 15 AND 22</b>. Tipea:', r:'SELECT DISTINCT guild FROM players WHERE level BETWEEN 15 AND 22', h:'DISTINCT + BETWEEN', n:2},
  {q:'Muestra players donde <b>level BETWEEN 10 AND 20 AND nickname IS NOT NULL</b>. Tipea:', r:'SELECT * FROM players WHERE level BETWEEN 10 AND 20 AND nickname IS NOT NULL', h:'BETWEEN + IS NOT NULL', n:2},
  {q:'Muestra matches donde <b>score NOT BETWEEN 100 AND 200</b>. Tipea:', r:'SELECT * FROM matches WHERE score NOT BETWEEN 100 AND 200', h:'Usa NOT BETWEEN', n:2},
  {q:"Muestra players donde <b>nickname BETWEEN 'N' AND 'Z'</b>. Tipea:", r:"SELECT * FROM players WHERE nickname BETWEEN 'N' AND 'Z'", h:'BETWEEN con texto', n:2},
  {q:'Muestra assassins donde <b>level BETWEEN 15 AND 30 AND mentor_id = 1</b>. Tipea:', r:'SELECT * FROM assassins WHERE level BETWEEN 15 AND 30 AND mentor_id = 1', h:'BETWEEN + AND', n:2},
  {q:"Muestra players donde <b>(level BETWEEN 10 AND 20 OR level = 25) AND guild = 'Nova'</b>. Tipea:", r:"SELECT * FROM players WHERE (level BETWEEN 10 AND 20 OR level = 25) AND guild = 'Nova'", h:'Paréntesis + BETWEEN', n:3},
  {q:"Muestra <b>nickname, level, guild</b> de players donde <b>level BETWEEN 15 AND 22 AND guild IN ('Nova', 'Rex')</b> ORDER BY <b>level DESC</b>. Tipea:", r:"SELECT nickname, level, guild FROM players WHERE level BETWEEN 15 AND 22 AND guild IN ('Nova', 'Rex') ORDER BY level DESC", h:'BETWEEN + IN + ORDER BY', n:3},
  {q:"Muestra players donde <b>created_at BETWEEN '2024-06-01' AND '2024-12-31' AND level > 15</b>. Tipea:", r:"SELECT * FROM players WHERE created_at BETWEEN '2024-06-01' AND '2024-12-31' AND level > 15", h:'Fecha + AND', n:3},
  {q:'Muestra <b>nickname, power</b> de warriors donde <b>power BETWEEN 80 AND 120</b> ORDER BY <b>power DESC</b> LIMIT <b>3</b>. Tipea:', r:'SELECT nickname, power FROM warriors WHERE power BETWEEN 80 AND 120 ORDER BY power DESC LIMIT 3', h:'BETWEEN + ORDER BY + LIMIT', n:3},
  {q:"Cuenta players donde <b>level BETWEEN 10 AND 20 AND guild = 'Nova'</b>. Tipea:", r:"SELECT COUNT(*) FROM players WHERE level BETWEEN 10 AND 20 AND guild = 'Nova'", h:'COUNT + BETWEEN + AND', n:3},
  {q:'Muestra matches donde <b>score BETWEEN 100 AND 200 AND player_id IN (1, 4)</b> ORDER BY <b>score DESC</b>. Tipea:', r:'SELECT * FROM matches WHERE score BETWEEN 100 AND 200 AND player_id IN (1, 4) ORDER BY score DESC', h:'BETWEEN + IN + ORDER BY', n:3},
  {q:"BOSS: Muestra <b>nickname, level, guild</b> de players donde <b>level BETWEEN 15 AND 25 AND guild IN ('Nova', 'Kai') AND nickname IS NOT NULL</b> ORDER BY <b>level DESC</b> LIMIT <b>5</b>. Tipea:", r:"SELECT nickname, level, guild FROM players WHERE level BETWEEN 15 AND 25 AND guild IN ('Nova', 'Kai') AND nickname IS NOT NULL ORDER BY level DESC LIMIT 5", h:'BOSS between', n:3}
],
like: [
  {q:'TEORÍA 1/10 - ¿Qué hace LIKE?', r:'Busca texto parecido, no exacto', opts:['Busca texto parecido, no exacto','Busca texto idéntico letra por letra','Ordena el texto alfabéticamente','Cuenta cuántas letras tiene el texto'], h:'LIKE = parecido'},
  {q:'TEORÍA 2/10 - ¿Qué significa % en LIKE?', r:'Cualquier cosa, cualquier cantidad de letras', opts:['Cualquier cosa, cualquier cantidad de letras','Exactamente una letra','Un porcentaje del total','Que el texto termina ahí'], h:'% = todo'},
  {q:'TEORÍA 3/10 - ¿Qué significa _ en LIKE?', r:'Un solo caracter, una sola letra', opts:['Un solo caracter, una sola letra','Cualquier cantidad de letras','Un espacio en blanco','Que falta un dato'], h:'_ = 1 letra'},
  {q:'TEORÍA 4/10 - Si pides nickname LIKE N%, ¿qué traes?', r:'Los que empiezan con N', opts:['Los que empiezan con N','Los que terminan con N','Los que contienen N en cualquier parte','Los que se llaman exactamente N'], h:'N% = empieza con N'},
  {q:'TEORÍA 5/10 - ¿Qué hace NOT LIKE?', r:'Que NO se parezca', opts:['Que NO se parezca','Que se parezca el doble','Que ordene al revés','Que borre los parecidos'], h:'NOT LIKE = que no se parezca'},
  {q:{sqlite:'TEORÍA 6/10 - En SQLite, nickname LIKE \'n%\' ¿trae a los que empiezan con N mayúscula?',postgres:'TEORÍA 6/10 - En Postgres, nickname LIKE \'n%\' ¿trae a los que empiezan con N mayúscula?'},
   r:{sqlite:'Sí, LIKE en SQLite no distingue mayúsculas',postgres:'No, LIKE en Postgres sí distingue mayúsculas'},
   opts:{sqlite:['Sí, LIKE en SQLite no distingue mayúsculas','No, LIKE en SQLite sí distingue mayúsculas','Solo si usas ILIKE','Solo con NOT LIKE'],postgres:['No, LIKE en Postgres sí distingue mayúsculas','Sí, LIKE en Postgres no distingue mayúsculas','Solo si la tabla está en minúsculas','Solo con NOT LIKE']},
   h:{sqlite:'SQLite LIKE = sin distinguir',postgres:'Postgres LIKE = distingue'}},
  {q:{sqlite:'TEORÍA 7/10 - ¿Cuál línea está INCORRECTA?',postgres:'TEORÍA 7/10 - ¿Cuál línea busca sin importar mayúsculas en Postgres?'},
   r:{sqlite:"SELECT * FROM players WHERE nickname LIKE N%;",postgres:"SELECT * FROM players WHERE nickname ILIKE 'n%';"},
   opts:{sqlite:["SELECT * FROM players WHERE nickname LIKE N%;","SELECT * FROM players WHERE nickname LIKE 'N%';","SELECT * FROM players WHERE nickname LIKE '%a';","SELECT * FROM players WHERE nickname NOT LIKE 'N%';"],postgres:["SELECT * FROM players WHERE nickname ILIKE 'n%';","SELECT * FROM players WHERE nickname LIKE 'n%';","SELECT * FROM players WHERE nickname = 'n%';","SELECT * FROM players WHERE nickname NOT LIKE 'n%';"]},
   h:{sqlite:'Al texto le faltan comillas',postgres:'ILIKE = LIKE sin distinguir'}},
  {q:'TEORÍA 8/10 - ¿Cuál línea está CORRECTA para los que terminan con a?', r:"SELECT * FROM players WHERE nickname LIKE '%a';", opts:["SELECT * FROM players WHERE nickname LIKE '%a';","SELECT * FROM players WHERE nickname LIKE 'a%';","SELECT * FROM players WHERE nickname LIKE '%a%';","SELECT * FROM players WHERE nickname = '%a';"], h:'%a = termina con a'},
  {q:{sqlite:'TEORÍA 9/10 - ¿Cuál línea está CORRECTA con NOT LIKE?',postgres:'TEORÍA 9/10 - ¿Cuál línea está CORRECTA con NOT ILIKE?'},
   r:{sqlite:"SELECT * FROM players WHERE nickname NOT LIKE 'N%';",postgres:"SELECT * FROM players WHERE nickname NOT ILIKE 'n%';"},
   opts:{sqlite:["SELECT * FROM players WHERE nickname NOT LIKE 'N%';","SELECT * FROM players WHERE nickname LIKE NOT 'N%';","SELECT * FROM players WHERE NOT nickname LIKE 'N%' AND;","SELECT * FROM players WHERE nickname NOT = 'N%';"],postgres:["SELECT * FROM players WHERE nickname NOT ILIKE 'n%';","SELECT * FROM players WHERE nickname ILIKE NOT 'n%';","SELECT * FROM players WHERE nickname NOT LIKE 'n%' ILIKE;","SELECT * FROM players WHERE nickname NOT = 'n%';"]},
   h:{sqlite:'NOT LIKE',postgres:'NOT ILIKE'}},
  {q:'TEORÍA 10/10 - ¿Cuál línea está INCORRECTA?', r:"SELECT * FROM players WHERE nickname LIKE '_ex' AND;", opts:["SELECT * FROM players WHERE nickname LIKE '_ex' AND;","SELECT * FROM players WHERE nickname LIKE '_ex';","SELECT * FROM players WHERE nickname LIKE '_ex' AND level > 10;","SELECT * FROM players WHERE nickname NOT LIKE '_ex';"], h:'Después de AND falta otra condición'},
  {q:"Muestra players donde <b>nickname LIKE 'N%'</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE 'N%'", opts:["SELECT * FROM players WHERE nickname LIKE 'N%'","SELECT * FROM players WHERE nickname LIKE '%N'","SELECT * FROM players WHERE nickname = 'N%'","SELECT * FROM players WHERE nickname LIKE 'N*'"], h:'Usa LIKE', n:1},
  {q:"Muestra players donde <b>nickname LIKE '%x%'</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE '%x%'", opts:["SELECT * FROM players WHERE nickname LIKE '%x%'","SELECT * FROM players WHERE nickname LIKE 'x%'","SELECT * FROM players WHERE nickname LIKE '%x'","SELECT * FROM players WHERE nickname LIKE '_x_'"], h:'Usa LIKE', n:1},
  {q:"Muestra players donde <b>nickname NOT LIKE 'N%'</b>. Tipea:", r:"SELECT * FROM players WHERE nickname NOT LIKE 'N%'", opts:["SELECT * FROM players WHERE nickname NOT LIKE 'N%'","SELECT * FROM players WHERE nickname LIKE NOT 'N%'","SELECT * FROM players WHERE nickname NOT = 'N%'","SELECT * FROM players WHERE NOT nickname = 'N%'"], h:'Usa NOT LIKE', n:1},
  {q:"Muestra players donde <b>nickname LIKE '_ex'</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE '_ex'", opts:["SELECT * FROM players WHERE nickname LIKE '_ex'","SELECT * FROM players WHERE nickname LIKE '%ex'","SELECT * FROM players WHERE nickname LIKE '__ex'","SELECT * FROM players WHERE nickname = '_ex'"], h:'_ es un caracter', n:1},
  {q:"Muestra players donde <b>nickname LIKE '%a'</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE '%a'", opts:["SELECT * FROM players WHERE nickname LIKE '%a'","SELECT * FROM players WHERE nickname LIKE 'a%'","SELECT * FROM players WHERE nickname LIKE '%a%'","SELECT * FROM players WHERE nickname LIKE '_a'"], h:'Usa LIKE', n:1},
  {q:"Muestra players donde <b>nickname LIKE 'A%'</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE 'A%'", opts:["SELECT * FROM players WHERE nickname LIKE 'A%'","SELECT * FROM players WHERE nickname LIKE '%A'","SELECT * FROM players WHERE nickname LIKE '%A%'","SELECT * FROM players WHERE nickname = 'A'"], h:'Usa LIKE', n:1},
  {q:"Muestra players donde <b>guild LIKE 'N%'</b>. Tipea:", r:"SELECT * FROM players WHERE guild LIKE 'N%'", opts:["SELECT * FROM players WHERE guild LIKE 'N%'","SELECT * FROM players WHERE nickname LIKE 'N%'","SELECT * FROM guilds WHERE guild LIKE 'N%'","SELECT * FROM players WHERE guild LIKE '%N'"], h:'Usa LIKE', n:1},
  {q:"Muestra players donde <b>nickname LIKE 'L%'</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE 'L%'", opts:["SELECT * FROM players WHERE nickname LIKE 'L%'","SELECT * FROM players WHERE nickname LIKE '%L'","SELECT * FROM players WHERE nickname LIKE '%L%'","SELECT * FROM players WHERE nickname LIKE 'L_'"], h:'Usa LIKE', n:1},
  {q:"Muestra players donde <b>nickname LIKE '%o'</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE '%o'", opts:["SELECT * FROM players WHERE nickname LIKE '%o'","SELECT * FROM players WHERE nickname LIKE 'o%'","SELECT * FROM players WHERE nickname LIKE '%o%'","SELECT * FROM players WHERE nickname = 'o'"], h:'Usa LIKE', n:1},
  {q:"Muestra players donde <b>nickname LIKE '%un%'</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE '%un%'", opts:["SELECT * FROM players WHERE nickname LIKE '%un%'","SELECT * FROM players WHERE nickname LIKE 'un%'","SELECT * FROM players WHERE nickname LIKE '%un'","SELECT * FROM players WHERE nickname LIKE '_un_'"], h:'Contiene un', n:1},
  {q:"Muestra warriors donde <b>nickname LIKE 'B%'</b>. Tipea:", r:"SELECT * FROM warriors WHERE nickname LIKE 'B%'", opts:["SELECT * FROM warriors WHERE nickname LIKE 'B%'","SELECT * FROM players WHERE nickname LIKE 'B%'","SELECT * FROM warriors WHERE nickname LIKE '%B'","SELECT * FROM warriors WHERE guild LIKE 'B%'"], h:'LIKE en warriors', n:1},
  {q:"Muestra guilds donde <b>name LIKE 'N%'</b>. Tipea:", r:"SELECT * FROM guilds WHERE name LIKE 'N%'", opts:["SELECT * FROM guilds WHERE name LIKE 'N%'","SELECT * FROM guilds WHERE nickname LIKE 'N%'","SELECT * FROM players WHERE name LIKE 'N%'","SELECT * FROM guilds WHERE name LIKE '%N'"], h:'LIKE en guilds', n:1},
  {q:{sqlite:"Muestra players que empiecen con <b>n sin importar mayúsculas</b>. Tipea:",postgres:"Muestra players donde <b>nickname ILIKE 'n%'</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE nickname LIKE 'n%'",postgres:"SELECT * FROM players WHERE nickname ILIKE 'n%'"},
   opts:{sqlite:["SELECT * FROM players WHERE nickname LIKE 'n%'","SELECT * FROM players WHERE nickname ILIKE 'n%'","SELECT * FROM players WHERE nickname = 'n%'","SELECT * FROM players WHERE nickname LIKE '%n'"],postgres:["SELECT * FROM players WHERE nickname ILIKE 'n%'","SELECT * FROM players WHERE nickname LIKE 'n%'","SELECT * FROM players WHERE nickname = 'n%'","SELECT * FROM players WHERE nickname ILIKE '%n'"]},
   h:{sqlite:'LIKE ya no distingue',postgres:'Usa ILIKE'}, n:1},
  {q:{sqlite:"Muestra players que <b>NO empiecen con n</b>, sin importar mayúsculas. Tipea:",postgres:"Muestra players donde <b>nickname NOT ILIKE 'n%'</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE nickname NOT LIKE 'n%'",postgres:"SELECT * FROM players WHERE nickname NOT ILIKE 'n%'"},
   opts:{sqlite:["SELECT * FROM players WHERE nickname NOT LIKE 'n%'","SELECT * FROM players WHERE nickname NOT ILIKE 'n%'","SELECT * FROM players WHERE nickname LIKE 'n%'","SELECT * FROM players WHERE nickname NOT LIKE '%n'"],postgres:["SELECT * FROM players WHERE nickname NOT ILIKE 'n%'","SELECT * FROM players WHERE nickname NOT LIKE 'n%'","SELECT * FROM players WHERE nickname ILIKE 'n%'","SELECT * FROM players WHERE nickname NOT ILIKE '%n'"]},
   h:{sqlite:'NOT LIKE',postgres:'NOT ILIKE'}, n:1},
  {q:"Muestra <b>nickname</b> de players donde <b>nickname LIKE 'R%'</b>. Tipea:", r:"SELECT nickname FROM players WHERE nickname LIKE 'R%'", opts:["SELECT nickname FROM players WHERE nickname LIKE 'R%'","SELECT * FROM players WHERE nickname LIKE 'R%'","SELECT nickname FROM players WHERE nickname LIKE '%R'","SELECT level FROM players WHERE nickname LIKE 'R%'"], h:'Usa LIKE', n:2},
  {q:"Muestra players donde <b>nickname LIKE 'L%' AND level > 10</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE 'L%' AND level > 10", opts:["SELECT * FROM players WHERE nickname LIKE 'L%' AND level > 10","SELECT * FROM players WHERE nickname LIKE 'L%' OR level > 10","SELECT * FROM players WHERE nickname LIKE 'L%' AND level < 10","SELECT * FROM players WHERE nickname LIKE '%L' AND level > 10"], h:'LIKE + AND', n:2},
  {q:"Muestra players donde <b>nickname LIKE 'N%' AND guild = 'Nova'</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE 'N%' AND guild = 'Nova'", opts:["SELECT * FROM players WHERE nickname LIKE 'N%' AND guild = 'Nova'","SELECT * FROM players WHERE nickname LIKE 'N%' OR guild = 'Nova'","SELECT * FROM players WHERE guild LIKE 'N%' AND nickname = 'Nova'","SELECT * FROM players WHERE nickname LIKE '%N' AND guild = 'Nova'"], h:'LIKE + AND', n:2},
  {q:"Muestra <b>nickname, level</b> de players donde <b>nickname LIKE '%a'</b>. Tipea:", r:"SELECT nickname, level FROM players WHERE nickname LIKE '%a'", opts:["SELECT nickname, level FROM players WHERE nickname LIKE '%a'","SELECT nickname FROM players WHERE nickname LIKE '%a'","SELECT nickname, level FROM players WHERE nickname LIKE 'a%'","SELECT * FROM players WHERE nickname LIKE '%a'"], h:'Columnas + LIKE', n:2},
  {q:"Muestra players donde <b>nickname LIKE '___'</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE '___'", opts:["SELECT * FROM players WHERE nickname LIKE '___'","SELECT * FROM players WHERE nickname LIKE '%%%'","SELECT * FROM players WHERE nickname LIKE '__'","SELECT * FROM players WHERE nickname LIKE '____'"], h:'Tres letras exactas', n:2},
  {q:"Muestra players donde <b>nickname LIKE '____'</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE '____'", opts:["SELECT * FROM players WHERE nickname LIKE '____'","SELECT * FROM players WHERE nickname LIKE '___'","SELECT * FROM players WHERE nickname LIKE '%%%%'","SELECT * FROM players WHERE nickname LIKE '%___%'"], h:'Cuatro letras exactas', n:2},
  {q:"Muestra players donde <b>guild LIKE '%o%'</b>. Tipea:", r:"SELECT * FROM players WHERE guild LIKE '%o%'", opts:["SELECT * FROM players WHERE guild LIKE '%o%'","SELECT * FROM players WHERE guild LIKE 'o%'","SELECT * FROM players WHERE nickname LIKE '%o%'","SELECT * FROM players WHERE guild LIKE '%o'"], h:'Contiene o', n:2},
  {q:"Muestra assassins donde <b>nickname LIKE 'S%'</b>. Tipea:", r:"SELECT * FROM assassins WHERE nickname LIKE 'S%'", opts:["SELECT * FROM assassins WHERE nickname LIKE 'S%'","SELECT * FROM players WHERE nickname LIKE 'S%'","SELECT * FROM assassins WHERE nickname LIKE '%S'","SELECT * FROM assassins WHERE guild LIKE 'S%'"], h:'LIKE en assassins', n:2},
  {q:"Muestra gods donde <b>nickname LIKE '%s'</b>. Tipea:", r:"SELECT * FROM gods WHERE nickname LIKE '%s'", opts:["SELECT * FROM gods WHERE nickname LIKE '%s'","SELECT * FROM gods WHERE nickname LIKE 's%'","SELECT * FROM champions WHERE nickname LIKE '%s'","SELECT * FROM gods WHERE nickname LIKE '%s%'"], h:'LIKE en gods', n:2},
  {q:"Muestra players donde <b>nickname NOT LIKE '%a' AND level > 10</b>. Tipea:", r:"SELECT * FROM players WHERE nickname NOT LIKE '%a' AND level > 10", opts:["SELECT * FROM players WHERE nickname NOT LIKE '%a' AND level > 10","SELECT * FROM players WHERE nickname LIKE '%a' AND level > 10","SELECT * FROM players WHERE nickname NOT LIKE 'a%' AND level > 10","SELECT * FROM players WHERE nickname NOT LIKE '%a' OR level > 10"], h:'NOT LIKE + AND', n:2},
  {q:"Muestra <b>DISTINCT guild</b> de players donde <b>nickname LIKE 'N%'</b>. Tipea:", r:"SELECT DISTINCT guild FROM players WHERE nickname LIKE 'N%'", opts:["SELECT DISTINCT guild FROM players WHERE nickname LIKE 'N%'","SELECT guild FROM players WHERE nickname LIKE 'N%'","SELECT DISTINCT nickname FROM players WHERE nickname LIKE 'N%'","SELECT DISTINCT guild FROM players WHERE guild LIKE 'N%'"], h:'DISTINCT + LIKE', n:2},
  {q:{sqlite:"Muestra players cuyo <b>guild empiece con n</b> sin importar mayúsculas y <b>level > 10</b>. Tipea:",postgres:"Muestra players donde <b>guild ILIKE 'n%' AND level > 10</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE guild LIKE 'n%' AND level > 10",postgres:"SELECT * FROM players WHERE guild ILIKE 'n%' AND level > 10"},
   opts:{sqlite:["SELECT * FROM players WHERE guild LIKE 'n%' AND level > 10","SELECT * FROM players WHERE guild ILIKE 'n%' AND level > 10","SELECT * FROM players WHERE nickname LIKE 'n%' AND level > 10","SELECT * FROM players WHERE guild LIKE '%n' AND level > 10"],postgres:["SELECT * FROM players WHERE guild ILIKE 'n%' AND level > 10","SELECT * FROM players WHERE guild LIKE 'n%' AND level > 10","SELECT * FROM players WHERE nickname ILIKE 'n%' AND level > 10","SELECT * FROM players WHERE guild ILIKE '%n' AND level > 10"]},
   h:{sqlite:'LIKE + AND',postgres:'ILIKE + AND'}, n:2},
  {q:{sqlite:"Muestra players cuyo <b>guild contenga ov</b> sin importar mayúsculas. Tipea:",postgres:"Muestra players donde <b>guild ILIKE '%ov%'</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE guild LIKE '%ov%'",postgres:"SELECT * FROM players WHERE guild ILIKE '%ov%'"},
   opts:{sqlite:["SELECT * FROM players WHERE guild LIKE '%ov%'","SELECT * FROM players WHERE guild ILIKE '%ov%'","SELECT * FROM players WHERE guild LIKE 'ov%'","SELECT * FROM players WHERE nickname LIKE '%ov%'"],postgres:["SELECT * FROM players WHERE guild ILIKE '%ov%'","SELECT * FROM players WHERE guild LIKE '%ov%'","SELECT * FROM players WHERE guild ILIKE 'ov%'","SELECT * FROM players WHERE nickname ILIKE '%ov%'"]},
   h:{sqlite:'LIKE ya no distingue',postgres:'Usa ILIKE'}, n:2},
  {q:{sqlite:"Muestra <b>nickname</b> de players que <b>terminen en A</b> sin importar mayúsculas. Tipea:",postgres:"Muestra <b>nickname</b> de players donde <b>nickname ILIKE '%a'</b>. Tipea:"},
   r:{sqlite:"SELECT nickname FROM players WHERE nickname LIKE '%a'",postgres:"SELECT nickname FROM players WHERE nickname ILIKE '%a'"},
   opts:{sqlite:["SELECT nickname FROM players WHERE nickname LIKE '%a'","SELECT nickname FROM players WHERE nickname ILIKE '%a'","SELECT nickname FROM players WHERE nickname LIKE 'a%'","SELECT * FROM players WHERE nickname LIKE '%a'"],postgres:["SELECT nickname FROM players WHERE nickname ILIKE '%a'","SELECT nickname FROM players WHERE nickname LIKE '%a'","SELECT nickname FROM players WHERE nickname ILIKE 'a%'","SELECT * FROM players WHERE nickname ILIKE '%a'"]},
   h:{sqlite:'LIKE ya no distingue',postgres:'Usa ILIKE'}, n:2},
  {q:"Muestra players donde <b>(nickname LIKE 'N%' OR nickname LIKE 'R%') AND level > 10</b>. Tipea:", r:"SELECT * FROM players WHERE (nickname LIKE 'N%' OR nickname LIKE 'R%') AND level > 10", opts:["SELECT * FROM players WHERE (nickname LIKE 'N%' OR nickname LIKE 'R%') AND level > 10","SELECT * FROM players WHERE nickname LIKE 'N%' OR nickname LIKE 'R%' AND level > 10","SELECT * FROM players WHERE (nickname LIKE 'N%' AND nickname LIKE 'R%') AND level > 10","SELECT * FROM players WHERE (nickname LIKE 'N%' OR nickname LIKE 'R%') OR level > 10"], h:'Paréntesis + LIKE', n:3},
  {q:"Muestra <b>nickname, level, guild</b> de players donde <b>nickname LIKE '%a' AND level BETWEEN 10 AND 25</b>. Tipea:", r:"SELECT nickname, level, guild FROM players WHERE nickname LIKE '%a' AND level BETWEEN 10 AND 25", opts:["SELECT nickname, level, guild FROM players WHERE nickname LIKE '%a' AND level BETWEEN 10 AND 25","SELECT nickname, level FROM players WHERE nickname LIKE '%a' AND level BETWEEN 10 AND 25","SELECT nickname, level, guild FROM players WHERE nickname LIKE 'a%' AND level BETWEEN 10 AND 25","SELECT nickname, level, guild FROM players WHERE nickname LIKE '%a' OR level BETWEEN 10 AND 25"], h:'LIKE + BETWEEN', n:3},
  {q:"Muestra players donde <b>guild LIKE 'N%' AND nickname NOT LIKE 'N%'</b>. Tipea:", r:"SELECT * FROM players WHERE guild LIKE 'N%' AND nickname NOT LIKE 'N%'", opts:["SELECT * FROM players WHERE guild LIKE 'N%' AND nickname NOT LIKE 'N%'","SELECT * FROM players WHERE guild LIKE 'N%' AND nickname LIKE 'N%'","SELECT * FROM players WHERE nickname LIKE 'N%' AND guild NOT LIKE 'N%'","SELECT * FROM players WHERE guild NOT LIKE 'N%' AND nickname NOT LIKE 'N%'"], h:'LIKE + NOT LIKE', n:3},
  {q:"Muestra players donde <b>nickname LIKE '%a' AND guild IN ('Nova', 'Rex')</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE '%a' AND guild IN ('Nova', 'Rex')", opts:["SELECT * FROM players WHERE nickname LIKE '%a' AND guild IN ('Nova', 'Rex')","SELECT * FROM players WHERE nickname LIKE '%a' OR guild IN ('Nova', 'Rex')","SELECT * FROM players WHERE nickname LIKE '%a' AND guild NOT IN ('Nova', 'Rex')","SELECT * FROM players WHERE nickname LIKE 'a%' AND guild IN ('Nova', 'Rex')"], h:'LIKE + IN', n:3},
  {q:"Muestra warriors donde <b>nickname LIKE '%a%' AND power > 50</b>. Tipea:", r:"SELECT * FROM warriors WHERE nickname LIKE '%a%' AND power > 50", opts:["SELECT * FROM warriors WHERE nickname LIKE '%a%' AND power > 50","SELECT * FROM warriors WHERE nickname LIKE '%a%' OR power > 50","SELECT * FROM players WHERE nickname LIKE '%a%' AND power > 50","SELECT * FROM warriors WHERE nickname LIKE 'a%' AND power > 50"], h:'LIKE + AND', n:3},
  {q:"Muestra players donde <b>nickname LIKE '_u%'</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE '_u%'", opts:["SELECT * FROM players WHERE nickname LIKE '_u%'","SELECT * FROM players WHERE nickname LIKE '%u%'","SELECT * FROM players WHERE nickname LIKE 'u%'","SELECT * FROM players WHERE nickname LIKE '__u%'"], h:'Segunda letra u', n:3},
  {q:{sqlite:"Muestra players que empiecen con <b>l o n</b> sin importar mayúsculas. Tipea:",postgres:"Muestra players donde <b>nickname ILIKE 'l%' OR nickname ILIKE 'n%'</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE nickname LIKE 'l%' OR nickname LIKE 'n%'",postgres:"SELECT * FROM players WHERE nickname ILIKE 'l%' OR nickname ILIKE 'n%'"},
   opts:{sqlite:["SELECT * FROM players WHERE nickname LIKE 'l%' OR nickname LIKE 'n%'","SELECT * FROM players WHERE nickname ILIKE 'l%' OR nickname ILIKE 'n%'","SELECT * FROM players WHERE nickname LIKE 'l%' AND nickname LIKE 'n%'","SELECT * FROM players WHERE nickname LIKE '%l' OR nickname LIKE '%n'"],postgres:["SELECT * FROM players WHERE nickname ILIKE 'l%' OR nickname ILIKE 'n%'","SELECT * FROM players WHERE nickname LIKE 'l%' OR nickname LIKE 'n%'","SELECT * FROM players WHERE nickname ILIKE 'l%' AND nickname ILIKE 'n%'","SELECT * FROM players WHERE nickname ILIKE '%l' OR nickname ILIKE '%n'"]},
   h:{sqlite:'LIKE + OR',postgres:'ILIKE + OR'}, n:3},
  {q:{sqlite:"Muestra players donde <b>nickname LIKE 'n%' AND level > 10</b>. Tipea:",postgres:"Muestra players donde <b>nickname ILIKE 'n%' AND level > 10</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE nickname LIKE 'n%' AND level > 10",postgres:"SELECT * FROM players WHERE nickname ILIKE 'n%' AND level > 10"},
   opts:{sqlite:["SELECT * FROM players WHERE nickname LIKE 'n%' AND level > 10","SELECT * FROM players WHERE nickname ILIKE 'n%' AND level > 10","SELECT * FROM players WHERE nickname LIKE 'n%' OR level > 10","SELECT * FROM players WHERE nickname LIKE '%n' AND level > 10"],postgres:["SELECT * FROM players WHERE nickname ILIKE 'n%' AND level > 10","SELECT * FROM players WHERE nickname LIKE 'n%' AND level > 10","SELECT * FROM players WHERE nickname ILIKE 'n%' OR level > 10","SELECT * FROM players WHERE nickname ILIKE '%n' AND level > 10"]},
   h:{sqlite:'LIKE + AND',postgres:'ILIKE + AND'}, n:3},
  {q:{sqlite:"Muestra <b>nickname, guild</b> de players cuyo guild empiece con <b>n</b> y nickname <b>no empiece con n</b>, sin importar mayúsculas. Tipea:",postgres:"Muestra <b>nickname, guild</b> de players donde <b>guild ILIKE 'n%' AND nickname NOT ILIKE 'n%'</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, guild FROM players WHERE guild LIKE 'n%' AND nickname NOT LIKE 'n%'",postgres:"SELECT nickname, guild FROM players WHERE guild ILIKE 'n%' AND nickname NOT ILIKE 'n%'"},
   opts:{sqlite:["SELECT nickname, guild FROM players WHERE guild LIKE 'n%' AND nickname NOT LIKE 'n%'","SELECT nickname, guild FROM players WHERE guild ILIKE 'n%' AND nickname NOT ILIKE 'n%'","SELECT nickname, guild FROM players WHERE guild LIKE 'n%' AND nickname LIKE 'n%'","SELECT * FROM players WHERE guild LIKE 'n%' AND nickname NOT LIKE 'n%'"],postgres:["SELECT nickname, guild FROM players WHERE guild ILIKE 'n%' AND nickname NOT ILIKE 'n%'","SELECT nickname, guild FROM players WHERE guild LIKE 'n%' AND nickname NOT LIKE 'n%'","SELECT nickname, guild FROM players WHERE guild ILIKE 'n%' AND nickname ILIKE 'n%'","SELECT * FROM players WHERE guild ILIKE 'n%' AND nickname NOT ILIKE 'n%'"]},
   h:{sqlite:'LIKE + NOT LIKE',postgres:'ILIKE + NOT ILIKE'}, n:3},
  {q:"Muestra players donde <b>nickname LIKE '%a%' AND guild IS NOT NULL AND level >= 15</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE '%a%' AND guild IS NOT NULL AND level >= 15", opts:["SELECT * FROM players WHERE nickname LIKE '%a%' AND guild IS NOT NULL AND level >= 15","SELECT * FROM players WHERE nickname LIKE '%a%' AND guild <> NULL AND level >= 15","SELECT * FROM players WHERE nickname LIKE 'a%' AND guild IS NOT NULL AND level >= 15","SELECT * FROM players WHERE nickname LIKE '%a%' OR guild IS NOT NULL AND level >= 15"], h:'LIKE + IS NOT NULL', n:3},
  {q:{sqlite:"Muestra <b>nickname, level</b> de players cuyo nickname contenga <b>luna</b> sin importar mayúsculas y <b>level > 20</b>. Tipea:",postgres:"Muestra <b>nickname, level</b> de players donde <b>nickname ILIKE '%luna%' AND level > 20</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, level FROM players WHERE nickname LIKE '%luna%' AND level > 20",postgres:"SELECT nickname, level FROM players WHERE nickname ILIKE '%luna%' AND level > 20"},
   opts:{sqlite:["SELECT nickname, level FROM players WHERE nickname LIKE '%luna%' AND level > 20","SELECT nickname, level FROM players WHERE nickname ILIKE '%luna%' AND level > 20","SELECT nickname, level FROM players WHERE nickname LIKE 'luna' AND level > 20","SELECT nickname FROM players WHERE nickname LIKE '%luna%' AND level > 20"],postgres:["SELECT nickname, level FROM players WHERE nickname ILIKE '%luna%' AND level > 20","SELECT nickname, level FROM players WHERE nickname LIKE '%luna%' AND level > 20","SELECT nickname, level FROM players WHERE nickname ILIKE 'luna' AND level > 20","SELECT nickname FROM players WHERE nickname ILIKE '%luna%' AND level > 20"]},
   h:{sqlite:'LIKE ya no distingue',postgres:'Usa ILIKE'}, n:3},
  {q:{sqlite:"BOSS: Muestra <b>nickname, level, guild</b> de players donde <b>(nickname LIKE 'N%' OR nickname LIKE '%a') AND level >= 15</b>. Tipea:",postgres:"BOSS: Muestra <b>nickname, level, guild</b> de players donde <b>(nickname ILIKE 'n%' OR nickname ILIKE '%a') AND level >= 15</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, level, guild FROM players WHERE (nickname LIKE 'N%' OR nickname LIKE '%a') AND level >= 15",postgres:"SELECT nickname, level, guild FROM players WHERE (nickname ILIKE 'n%' OR nickname ILIKE '%a') AND level >= 15"},
   opts:{sqlite:["SELECT nickname, level, guild FROM players WHERE (nickname LIKE 'N%' OR nickname LIKE '%a') AND level >= 15","SELECT nickname, level, guild FROM players WHERE nickname LIKE 'N%' OR nickname LIKE '%a' AND level >= 15","SELECT nickname, level, guild FROM players WHERE (nickname LIKE 'N%' OR nickname LIKE '%a') AND level > 15","SELECT nickname, level FROM players WHERE (nickname LIKE 'N%' OR nickname LIKE '%a') AND level >= 15"],postgres:["SELECT nickname, level, guild FROM players WHERE (nickname ILIKE 'n%' OR nickname ILIKE '%a') AND level >= 15","SELECT nickname, level, guild FROM players WHERE (nickname LIKE 'n%' OR nickname LIKE '%a') AND level >= 15","SELECT nickname, level, guild FROM players WHERE nickname ILIKE 'n%' OR nickname ILIKE '%a' AND level >= 15","SELECT nickname, level, guild FROM players WHERE (nickname ILIKE 'n%' OR nickname ILIKE '%a') AND level > 15"]},
   h:'BOSS like', n:3}
],
alias: [
  {q:'TEORÍA 1/10 - ¿Qué hace AS?', r:'Le pone apodo a una columna, le cambia cómo se ve', h:'AS = apodo'},
  {q:'TEORÍA 2/10 - ¿AS cambia la tabla de verdad?', r:'No, solo cómo se ve el resultado', h:'Solo se ve'},
  {q:'TEORÍA 3/10 - ¿Cómo es la estructura de AS?', r:'SELECT columna AS apodo FROM tabla', h:'Columna AS apodo'},
  {q:'TEORÍA 4/10 - Si pides nickname AS alias, ¿cómo se ve nickname?', r:'Se ve como alias', h:'Se ve como alias'},
  {q:'TEORÍA 5/10 - ¿Se puede poner AS sin poner AS?', r:'Sí, SELECT nickname alias también jala', h:'Sin AS también'},
  {q:'TEORÍA 6/10 - ¿Cuál línea está CORRECTA?', r:'SELECT nickname AS alias FROM players;', h:'AS + apodo'},
  {q:'TEORÍA 7/10 - ¿Cuál línea está INCORRECTA?', r:'SELECT nickname AS FROM players;', h:'Después de AS falta el apodo'},
  {q:'TEORÍA 8/10 - ¿Cuál línea está CORRECTA con 2 AS?', r:'SELECT nickname AS alias, guild_id AS gremio FROM players;', h:'2 AS con coma'},
  {q:'TEORÍA 9/10 - ¿Cuál línea está CORRECTA con COUNT?', r:'SELECT COUNT(*) AS total FROM players;', h:'COUNT AS total'},
  {q:'TEORÍA 10/10 - ¿Cuál línea está INCORRECTA?', r:'SELECT nickname alias FROM players WHERE;', h:'Después de WHERE falta la condición'},
  {q:'Saca <b>nickname como alias</b> de players. Tipea:', r:'SELECT nickname AS alias FROM players', h:'Usa AS', n:1},
  {q:'Saca <b>level como nivel</b> de players. Tipea:', r:'SELECT level AS nivel FROM players', h:'Usa AS', n:1},
  {q:'Saca <b>nickname, level como nivel</b> de players. Tipea:', r:'SELECT nickname, level AS nivel FROM players', h:'Usa AS', n:1},
  {q:'Saca <b>nickname como guerrero</b> de warriors. Tipea:', r:'SELECT nickname AS guerrero FROM warriors', h:'Usa AS', n:1},
  {q:'Saca <b>power como poder</b> de warriors. Tipea:', r:'SELECT power AS poder FROM warriors', h:'Usa AS', n:1},
  {q:'Saca <b>nickname, power como poder</b> de warriors. Tipea:', r:'SELECT nickname, power AS poder FROM warriors', h:'Usa AS', n:1},
  {q:'Saca <b>nickname como asesino</b> de assassins. Tipea:', r:'SELECT nickname AS asesino FROM assassins', h:'Usa AS', n:1},
  {q:'Saca <b>mentor_id como mentor</b> de assassins. Tipea:', r:'SELECT mentor_id AS mentor FROM assassins', h:'Usa AS', n:1},
  {q:'Saca <b>name como gremio</b> de guilds. Tipea:', r:'SELECT name AS gremio FROM guilds', h:'Usa AS', n:1},
  {q:'Saca <b>score como puntos</b> de matches. Tipea:', r:'SELECT score AS puntos FROM matches', h:'Usa AS', n:1},
  {q:'Saca <b>fecha como dia</b> de matches. Tipea:', r:'SELECT fecha AS dia FROM matches', h:'Usa AS', n:1},
  {q:'Saca <b>nickname como campeon</b> de champions. Tipea:', r:'SELECT nickname AS campeon FROM champions', h:'Usa AS', n:1},
  {q:'Saca <b>nickname como dios</b> de gods. Tipea:', r:'SELECT nickname AS dios FROM gods', h:'Usa AS', n:1},
  {q:'Saca <b>nickname AS alias, guild_id AS gremio</b> de players. Tipea:', r:'SELECT nickname AS alias, guild_id AS gremio FROM players', h:'2 AS con coma', n:2},
  {q:'Saca <b>nickname alias sin AS</b> de players. Tipea:', r:'SELECT nickname alias FROM players', h:'Sin AS tambien jala', n:2},
  {q:'Saca <b>COUNT(*) como total</b> de players. Tipea:', r:'SELECT COUNT(*) AS total FROM players', h:'COUNT AS', n:2},
  {q:'Saca <b>nickname como alias</b> de players donde <b>level > 10</b>. Tipea:', r:'SELECT nickname AS alias FROM players WHERE level > 10', h:'AS + WHERE', n:2},
  {q:'Saca <b>AVG(level) como promedio</b> de players. Tipea:', r:'SELECT AVG(level) AS promedio FROM players', h:'AVG AS', n:2},
  {q:'Saca <b>MAX(level) como maximo</b> de players. Tipea:', r:'SELECT MAX(level) AS maximo FROM players', h:'MAX AS', n:2},
  {q:'Saca <b>nickname como alias</b> de players <b>ORDER BY alias ASC</b>. Tipea:', r:'SELECT nickname AS alias FROM players ORDER BY alias ASC', h:'AS + ORDER BY', n:2},
  {q:'Saca <b>COUNT(*) como total</b> de warriors. Tipea:', r:'SELECT COUNT(*) AS total FROM warriors', h:'COUNT AS', n:2},
  {q:'Saca <b>COUNT(*) como partidas</b> de matches. Tipea:', r:'SELECT COUNT(*) AS partidas FROM matches', h:'COUNT AS', n:2},
  {q:'Saca <b>SUM(score) como total</b> de matches. Tipea:', r:'SELECT SUM(score) AS total FROM matches', h:'SUM AS', n:2},
  {q:'Saca <b>AVG(score) como promedio</b> de matches. Tipea:', r:'SELECT AVG(score) AS promedio FROM matches', h:'AVG AS', n:2},
  {q:'Saca <b>MIN(level) como minimo</b> de players. Tipea:', r:'SELECT MIN(level) AS minimo FROM players', h:'MIN AS', n:2},
  {q:'Saca <b>MAX(power) como maximo</b> de warriors. Tipea:', r:'SELECT MAX(power) AS maximo FROM warriors', h:'MAX AS', n:2},
  {q:'Saca <b>nickname como alias, level como nivel</b> de players. Tipea:', r:'SELECT nickname AS alias, level AS nivel FROM players', h:'2 AS con coma', n:2},
  {q:'Saca <b>id como jugador, nickname como alias</b> de players. Tipea:', r:'SELECT id AS jugador, nickname AS alias FROM players', h:'2 AS con coma', n:2},
  {q:'Saca <b>nickname como alias</b> de players donde <b>guild_id = 1</b>. Tipea:', r:'SELECT nickname AS alias FROM players WHERE guild_id = 1', h:'AS + WHERE', n:2},
  {q:'Saca <b>level como nivel</b> de players <b>ORDER BY nivel DESC</b>. Tipea:', r:'SELECT level AS nivel FROM players ORDER BY nivel DESC', h:'AS + ORDER BY', n:2},
  {q:'Saca <b>nickname como guerrero</b> de warriors donde <b>power >= 80</b>. Tipea:', r:'SELECT nickname AS guerrero FROM warriors WHERE power >= 80', h:'AS + WHERE', n:3},
  {q:'Saca <b>score como puntos</b> de matches donde <b>score > 100</b>. Tipea:', r:'SELECT score AS puntos FROM matches WHERE score > 100', h:'AS + WHERE', n:3},
  {q:'Saca <b>COUNT(DISTINCT guild_id) como gremios</b> de players. Tipea:', r:'SELECT COUNT(DISTINCT guild_id) AS gremios FROM players', h:'COUNT DISTINCT AS', n:3},
  {q:'Saca <b>nickname alias sin AS</b> de players donde <b>level < 10</b>. Tipea:', r:'SELECT nickname alias FROM players WHERE level < 10', h:'Sin AS + WHERE', n:3},
  {q:'Saca <b>AVG(level) como promedio</b> de assassins. Tipea:', r:'SELECT AVG(level) AS promedio FROM assassins', h:'AVG AS', n:3},
  {q:'Saca <b>SUM(level) como total</b> de champions. Tipea:', r:'SELECT SUM(level) AS total FROM champions', h:'SUM AS', n:3},
  {q:'Saca <b>nickname como alias, created_at como registro</b> de players. Tipea:', r:'SELECT nickname AS alias, created_at AS registro FROM players', h:'2 AS con coma', n:3},
  {q:'Saca <b>player_id como jugador, score como puntos</b> de matches. Tipea:', r:'SELECT player_id AS jugador, score AS puntos FROM matches', h:'2 AS con coma', n:3},
  {q:'Saca <b>nickname como guerrero, guild_id como gremio</b> de warriors. Tipea:', r:'SELECT nickname AS guerrero, guild_id AS gremio FROM warriors', h:'2 AS con coma', n:3},
  {q:'BOSS: Saca <b>COUNT(*) como total, AVG(level) como promedio, MAX(level) como mayor</b> de players donde <b>guild_id = 1</b>. Tipea:', r:'SELECT COUNT(*) AS total, AVG(level) AS promedio, MAX(level) AS mayor FROM players WHERE guild_id = 1', h:'BOSS AS', n:3}
],
math: [
  {q:'TEORÍA 1/10 - ¿Qué puedes hacer en SQL con números?', r:'Cuentas: sumar, restar, multiplicar, dividir', opts:['Cuentas: sumar, restar, multiplicar, dividir','Nomás contar filas','Nomás ordenarlos','Nada, SQL no hace cuentas'], h:'+ - * /'},
  {q:'TEORÍA 2/10 - ¿Qué hace level + 5?', r:'Le suma 5 a cada level', opts:['Le suma 5 a cada level','Le suma 5 al level más alto nomás','Cambia el level guardado en la tabla','Trae 5 filas más'], h:'Suma'},
  {q:'TEORÍA 3/10 - ¿Qué hace level * 2?', r:'El doble de level', opts:['El doble de level','Level al cuadrado','Level más 2','Dos filas por cada player'], h:'Multiplica'},
  {q:'TEORÍA 4/10 - ¿Qué hace level % 2?', r:'El residuo. Si es 0, es par', opts:['El residuo. Si es 0, es par','El porcentaje de level','Level entre 2 con decimal','Que level sea mayor que 2'], h:'% = residuo'},
  {q:'TEORÍA 5/10 - ¿Cómo es la estructura de una cuenta con AS?', r:'SELECT level + 10 AS bonus FROM players', opts:['SELECT level + 10 AS bonus FROM players','SELECT bonus AS level + 10 FROM players','SELECT level + 10 FROM players AS bonus','SELECT AS bonus level + 10 FROM players'], h:'Cuenta + AS'},
  {q:'TEORÍA 6/10 - Si level vale 15, ¿cuánto da level / 2?', r:'7, porque los dos son enteros y se pierde el decimal', opts:['7, porque los dos son enteros y se pierde el decimal','7.5, siempre sale decimal','8, redondea hacia arriba','Error, no se puede dividir'], h:'Entero entre entero = entero'},
  {q:'TEORÍA 7/10 - ¿Cuál línea está CORRECTA pa que salga decimal?', r:'SELECT level / 2.0 AS mitad FROM players;', opts:['SELECT level / 2.0 AS mitad FROM players;','SELECT level / 2 AS mitad FROM players;','SELECT level % 2.0 AS mitad FROM players;','SELECT level / AS mitad 2.0 FROM players;'], h:'2.0 en vez de 2'},
  {q:{sqlite:'TEORÍA 8/10 - En SQLite, ¿qué da 10 / 0?',postgres:'TEORÍA 8/10 - En Postgres, ¿qué da 10 / 0?'},
   r:{sqlite:'NULL, no truena',postgres:'Error, truena toda la consulta'},
   opts:{sqlite:['NULL, no truena','Error, truena toda la consulta','0','10'],postgres:['Error, truena toda la consulta','NULL, no truena','0','10']},
   h:{sqlite:'SQLite devuelve NULL',postgres:'Postgres truena'}},
  {q:{sqlite:'TEORÍA 9/10 - ¿Cuál línea está CORRECTA para el residuo?',postgres:'TEORÍA 9/10 - En Postgres, ¿qué hace level ^ 2?'},
   r:{sqlite:'SELECT * FROM players WHERE level % 2 = 0;',postgres:'Level al cuadrado, ^ es potencia'},
   opts:{sqlite:['SELECT * FROM players WHERE level % 2 = 0;','SELECT * FROM players WHERE level / 2 = 0;','SELECT * FROM players WHERE level ^ 2 = 0;','SELECT * FROM players WHERE level % 2;'],postgres:['Level al cuadrado, ^ es potencia','Level por 2, ^ es multiplicar','Level más 2','Error, ^ no existe en Postgres']},
   h:{sqlite:'% en WHERE',postgres:'^ = potencia'}},
  {q:'TEORÍA 10/10 - ¿Cuál línea está INCORRECTA?', r:'SELECT level / FROM players;', opts:['SELECT level / FROM players;','SELECT level / 2 FROM players;','SELECT level + 5 AS bonus FROM players;','SELECT level * 2 AS doble FROM players;'], h:'Después de / falta el número'},
  {q:'Saca <b>level + 10 como bonus</b> de players. Tipea:', r:'SELECT level + 10 AS bonus FROM players', opts:['SELECT level + 10 AS bonus FROM players','SELECT level + 10 FROM players','SELECT bonus AS level + 10 FROM players','SELECT level * 10 AS bonus FROM players'], h:'Usa +', n:1},
  {q:'Saca <b>level - 5 como diff</b> de players. Tipea:', r:'SELECT level - 5 AS diff FROM players', opts:['SELECT level - 5 AS diff FROM players','SELECT level + 5 AS diff FROM players','SELECT 5 - level AS diff FROM players','SELECT level - 5 FROM players'], h:'Usa -', n:1},
  {q:'Saca <b>level * 2 como doble</b> de players. Tipea:', r:'SELECT level * 2 AS doble FROM players', opts:['SELECT level * 2 AS doble FROM players','SELECT level + 2 AS doble FROM players','SELECT level * level AS doble FROM players','SELECT level x 2 AS doble FROM players'], h:'Usa *', n:1},
  {q:'Saca <b>level / 2 como mitad</b> de players. Tipea:', r:'SELECT level / 2 AS mitad FROM players', opts:['SELECT level / 2 AS mitad FROM players','SELECT level / 2.0 AS mitad FROM players','SELECT 2 / level AS mitad FROM players','SELECT level % 2 AS mitad FROM players'], h:'Usa /', n:1},
  {q:'Saca <b>level / 2.0 como mitad</b> de players, con decimal. Tipea:', r:'SELECT level / 2.0 AS mitad FROM players', opts:['SELECT level / 2.0 AS mitad FROM players','SELECT level / 2 AS mitad FROM players','SELECT level % 2.0 AS mitad FROM players','SELECT level * 2.0 AS mitad FROM players'], h:'2.0 pa decimal', n:1},
  {q:'Saca <b>level * 10 como score</b> de players. Tipea:', r:'SELECT level * 10 AS score FROM players', opts:['SELECT level * 10 AS score FROM players','SELECT level + 10 AS score FROM players','SELECT score AS level * 10 FROM players','SELECT level * 10 FROM players'], h:'Usa *', n:1},
  {q:'Saca <b>power + 20 como bonus</b> de warriors. Tipea:', r:'SELECT power + 20 AS bonus FROM warriors', opts:['SELECT power + 20 AS bonus FROM warriors','SELECT power + 20 AS bonus FROM players','SELECT level + 20 AS bonus FROM warriors','SELECT power * 20 AS bonus FROM warriors'], h:'Usa +', n:1},
  {q:'Saca <b>score * 2 como doble</b> de matches. Tipea:', r:'SELECT score * 2 AS doble FROM matches', opts:['SELECT score * 2 AS doble FROM matches','SELECT score + 2 AS doble FROM matches','SELECT score * 2 AS doble FROM players','SELECT score * score AS doble FROM matches'], h:'Usa *', n:1},
  {q:'Muestra players donde <b>level + 5 > 20</b>. Tipea:', r:'SELECT * FROM players WHERE level + 5 > 20', opts:['SELECT * FROM players WHERE level + 5 > 20','SELECT * FROM players WHERE level > 20 + 5','SELECT * FROM players WHERE level + 5 < 20','SELECT level + 5 FROM players WHERE level > 20'], h:'Cuenta en WHERE', n:1},
  {q:'Muestra players donde <b>level * 2 > 30</b>. Tipea:', r:'SELECT * FROM players WHERE level * 2 > 30', opts:['SELECT * FROM players WHERE level * 2 > 30','SELECT * FROM players WHERE level + 2 > 30','SELECT * FROM players WHERE level * 2 >= 30','SELECT * FROM players WHERE level > 30 * 2'], h:'Cuenta en WHERE', n:1},
  {q:'Muestra players donde <b>level % 2 = 0</b>. Tipea:', r:'SELECT * FROM players WHERE level % 2 = 0', opts:['SELECT * FROM players WHERE level % 2 = 0','SELECT * FROM players WHERE level % 2 = 1','SELECT * FROM players WHERE level / 2 = 0','SELECT * FROM players WHERE level % 0 = 2'], h:'Pares', n:1},
  {q:'Muestra players donde <b>level % 2 = 1</b>. Tipea:', r:'SELECT * FROM players WHERE level % 2 = 1', opts:['SELECT * FROM players WHERE level % 2 = 1','SELECT * FROM players WHERE level % 2 = 0','SELECT * FROM players WHERE level / 2 = 1','SELECT * FROM players WHERE level % 1 = 2'], h:'Impares', n:1},
  {q:'Muestra warriors donde <b>power - 10 > 60</b>. Tipea:', r:'SELECT * FROM warriors WHERE power - 10 > 60', opts:['SELECT * FROM warriors WHERE power - 10 > 60','SELECT * FROM warriors WHERE power + 10 > 60','SELECT * FROM players WHERE power - 10 > 60','SELECT * FROM warriors WHERE power - 10 < 60'], h:'Cuenta en WHERE', n:1},
  {q:{sqlite:'Saca <b>level al cuadrado como cuadrado</b> de players. Tipea:',postgres:'Saca <b>level ^ 2 como cuadrado</b> de players. Tipea:'},
   r:{sqlite:'SELECT level * level AS cuadrado FROM players',postgres:'SELECT level ^ 2 AS cuadrado FROM players'},
   opts:{sqlite:['SELECT level * level AS cuadrado FROM players','SELECT level ^ 2 AS cuadrado FROM players','SELECT level * 2 AS cuadrado FROM players','SELECT level + level AS cuadrado FROM players'],postgres:['SELECT level ^ 2 AS cuadrado FROM players','SELECT level * 2 AS cuadrado FROM players','SELECT level + level AS cuadrado FROM players','SELECT 2 ^ level AS cuadrado FROM players']},
   h:{sqlite:'Multiplícalo por sí mismo',postgres:'^ es potencia'}, n:1},
  {q:'Saca <b>nickname, level + 10 AS bonus</b> de players. Tipea:', r:'SELECT nickname, level + 10 AS bonus FROM players', opts:['SELECT nickname, level + 10 AS bonus FROM players','SELECT level + 10 AS bonus FROM players','SELECT nickname, level AS bonus FROM players','SELECT nickname + 10 AS bonus FROM players'], h:'Columna + cuenta', n:2},
  {q:'Saca <b>nickname, level * 2 AS doble</b> de players. Tipea:', r:'SELECT nickname, level * 2 AS doble FROM players', opts:['SELECT nickname, level * 2 AS doble FROM players','SELECT nickname, level + 2 AS doble FROM players','SELECT level * 2 AS doble FROM players','SELECT nickname * 2 AS doble FROM players'], h:'Columna + cuenta', n:2},
  {q:'Saca <b>nickname, power + level AS total</b> de warriors. Tipea:', r:'SELECT nickname, power + level AS total FROM warriors', opts:['SELECT nickname, power + level AS total FROM warriors','SELECT nickname, power * level AS total FROM warriors','SELECT nickname, power + 10 AS total FROM warriors','SELECT nickname, power + level AS total FROM players'], h:'Dos columnas sumadas', n:2},
  {q:'Muestra warriors donde <b>level + power > 100</b>. Tipea:', r:'SELECT * FROM warriors WHERE level + power > 100', opts:['SELECT * FROM warriors WHERE level + power > 100','SELECT * FROM warriors WHERE level * power > 100','SELECT * FROM warriors WHERE level > 100 AND power > 100','SELECT * FROM players WHERE level + power > 100'], h:'Dos columnas en WHERE', n:2},
  {q:'Saca <b>level + 5 como bonus, level * 2 AS doble</b> de players. Tipea:', r:'SELECT level + 5 AS bonus, level * 2 AS doble FROM players', opts:['SELECT level + 5 AS bonus, level * 2 AS doble FROM players','SELECT level + 5 AS bonus FROM players','SELECT level * 5 AS bonus, level + 2 AS doble FROM players','SELECT level + 5, level * 2 FROM players'], h:'Dos cuentas', n:2},
  {q:'Saca <b>score / 10 como puntos</b> de matches. Tipea:', r:'SELECT score / 10 AS puntos FROM matches', opts:['SELECT score / 10 AS puntos FROM matches','SELECT score / 10.0 AS puntos FROM matches','SELECT 10 / score AS puntos FROM matches','SELECT score % 10 AS puntos FROM matches'], h:'Usa /', n:2},
  {q:'Saca <b>score / 10.0 como puntos</b> de matches, con decimal. Tipea:', r:'SELECT score / 10.0 AS puntos FROM matches', opts:['SELECT score / 10.0 AS puntos FROM matches','SELECT score / 10 AS puntos FROM matches','SELECT score % 10.0 AS puntos FROM matches','SELECT score * 10.0 AS puntos FROM matches'], h:'10.0 pa decimal', n:2},
  {q:'Saca <b>score % 100 como resto</b> de matches. Tipea:', r:'SELECT score % 100 AS resto FROM matches', opts:['SELECT score % 100 AS resto FROM matches','SELECT score / 100 AS resto FROM matches','SELECT 100 % score AS resto FROM matches','SELECT score % 10 AS resto FROM matches'], h:'Usa %', n:2},
  {q:'Muestra players donde <b>level * 10 >= 200</b>. Tipea:', r:'SELECT * FROM players WHERE level * 10 >= 200', opts:['SELECT * FROM players WHERE level * 10 >= 200','SELECT * FROM players WHERE level * 10 > 200','SELECT * FROM players WHERE level + 10 >= 200','SELECT * FROM players WHERE level >= 200'], h:'Cuenta en WHERE', n:2},
  {q:'Muestra matches donde <b>score / 2 > 80</b>. Tipea:', r:'SELECT * FROM matches WHERE score / 2 > 80', opts:['SELECT * FROM matches WHERE score / 2 > 80','SELECT * FROM matches WHERE score % 2 > 80','SELECT * FROM matches WHERE score / 2 < 80','SELECT * FROM players WHERE score / 2 > 80'], h:'Cuenta en WHERE', n:2},
  {q:'Saca <b>nickname, level % 2 AS par</b> de players. Tipea:', r:'SELECT nickname, level % 2 AS par FROM players', opts:['SELECT nickname, level % 2 AS par FROM players','SELECT nickname, level / 2 AS par FROM players','SELECT level % 2 AS par FROM players','SELECT nickname, level % 2 FROM players'], h:'Residuo como columna', n:2},
  {q:'Saca <b>nickname, level / 2.0 AS mitad</b> de players, con decimal. Tipea:', r:'SELECT nickname, level / 2.0 AS mitad FROM players', opts:['SELECT nickname, level / 2.0 AS mitad FROM players','SELECT nickname, level / 2 AS mitad FROM players','SELECT nickname, level % 2.0 AS mitad FROM players','SELECT level / 2.0 AS mitad FROM players'], h:'2.0 pa decimal', n:2},
  {q:{sqlite:'Saca <b>power al cuadrado como cuadrado</b> de warriors. Tipea:',postgres:'Saca <b>power ^ 2 como cuadrado</b> de warriors. Tipea:'},
   r:{sqlite:'SELECT power * power AS cuadrado FROM warriors',postgres:'SELECT power ^ 2 AS cuadrado FROM warriors'},
   opts:{sqlite:['SELECT power * power AS cuadrado FROM warriors','SELECT power ^ 2 AS cuadrado FROM warriors','SELECT power * 2 AS cuadrado FROM warriors','SELECT power + power AS cuadrado FROM warriors'],postgres:['SELECT power ^ 2 AS cuadrado FROM warriors','SELECT power * 2 AS cuadrado FROM warriors','SELECT 2 ^ power AS cuadrado FROM warriors','SELECT power + power AS cuadrado FROM warriors']},
   h:{sqlite:'Multiplícalo por sí mismo',postgres:'^ es potencia'}, n:2},
  {q:'Saca <b>(level + 10) * 2 como total</b> de players. Tipea:', r:'SELECT (level + 10) * 2 AS total FROM players', opts:['SELECT (level + 10) * 2 AS total FROM players','SELECT level + 10 * 2 AS total FROM players','SELECT (level * 10) + 2 AS total FROM players','SELECT level + (10 * 2) AS total FROM players'], h:'Paréntesis en la cuenta', n:3},
  {q:'Saca <b>nickname, (power + level) * 2 AS total</b> de warriors. Tipea:', r:'SELECT nickname, (power + level) * 2 AS total FROM warriors', opts:['SELECT nickname, (power + level) * 2 AS total FROM warriors','SELECT nickname, power + level * 2 AS total FROM warriors','SELECT nickname, (power * level) + 2 AS total FROM warriors','SELECT (power + level) * 2 AS total FROM warriors'], h:'Paréntesis en la cuenta', n:3},
  {q:"Saca <b>nickname, level + 10 AS bonus</b> de players donde <b>guild = 'Nova'</b>. Tipea:", r:"SELECT nickname, level + 10 AS bonus FROM players WHERE guild = 'Nova'", opts:["SELECT nickname, level + 10 AS bonus FROM players WHERE guild = 'Nova'","SELECT nickname, level + 10 AS bonus FROM players WHERE nickname = 'Nova'","SELECT nickname, level AS bonus FROM players WHERE guild = 'Nova'","SELECT nickname, level + 10 AS bonus FROM players WHERE guild LIKE 'Nova' AND level > 10"], h:'Cuenta + WHERE', n:3},
  {q:'Muestra players donde <b>level % 2 = 0 AND level > 10</b>. Tipea:', r:'SELECT * FROM players WHERE level % 2 = 0 AND level > 10', opts:['SELECT * FROM players WHERE level % 2 = 0 AND level > 10','SELECT * FROM players WHERE level % 2 = 0 OR level > 10','SELECT * FROM players WHERE level % 2 = 1 AND level > 10','SELECT * FROM players WHERE level / 2 = 0 AND level > 10'], h:'% + AND', n:3},
  {q:"Muestra players donde <b>nickname LIKE 'N%' AND level * 2 > 30</b>. Tipea:", r:"SELECT * FROM players WHERE nickname LIKE 'N%' AND level * 2 > 30", opts:["SELECT * FROM players WHERE nickname LIKE 'N%' AND level * 2 > 30","SELECT * FROM players WHERE nickname LIKE 'N%' OR level * 2 > 30","SELECT * FROM players WHERE nickname LIKE '%N' AND level * 2 > 30","SELECT * FROM players WHERE nickname LIKE 'N%' AND level + 2 > 30"], h:'LIKE + cuenta', n:3},
  {q:'Muestra players donde <b>level BETWEEN 10 AND 20 AND level % 2 = 0</b>. Tipea:', r:'SELECT * FROM players WHERE level BETWEEN 10 AND 20 AND level % 2 = 0', opts:['SELECT * FROM players WHERE level BETWEEN 10 AND 20 AND level % 2 = 0','SELECT * FROM players WHERE level BETWEEN 10 AND 20 OR level % 2 = 0','SELECT * FROM players WHERE level BETWEEN 20 AND 10 AND level % 2 = 0','SELECT * FROM players WHERE level BETWEEN 10 AND 20 AND level % 2 = 1'], h:'BETWEEN + %', n:3},
  {q:"Saca <b>nickname, level + 5 AS bonus</b> de players donde <b>guild IN ('Nova', 'Rex')</b>. Tipea:", r:"SELECT nickname, level + 5 AS bonus FROM players WHERE guild IN ('Nova', 'Rex')", opts:["SELECT nickname, level + 5 AS bonus FROM players WHERE guild IN ('Nova', 'Rex')","SELECT nickname, level + 5 AS bonus FROM players WHERE guild NOT IN ('Nova', 'Rex')","SELECT nickname, level AS bonus FROM players WHERE guild IN ('Nova', 'Rex')","SELECT nickname, level + 5 AS bonus FROM players WHERE nickname IN ('Nova', 'Rex')"], h:'Cuenta + IN', n:3},
  {q:"Muestra players donde <b>(level + 5 > 20 OR level * 2 > 30) AND guild = 'Nova'</b>. Tipea:", r:"SELECT * FROM players WHERE (level + 5 > 20 OR level * 2 > 30) AND guild = 'Nova'", opts:["SELECT * FROM players WHERE (level + 5 > 20 OR level * 2 > 30) AND guild = 'Nova'","SELECT * FROM players WHERE level + 5 > 20 OR level * 2 > 30 AND guild = 'Nova'","SELECT * FROM players WHERE (level + 5 > 20 AND level * 2 > 30) AND guild = 'Nova'","SELECT * FROM players WHERE (level + 5 > 20 OR level * 2 > 30) OR guild = 'Nova'"], h:'Paréntesis + cuentas', n:3},
  {q:'Muestra warriors donde <b>power * 2 > 150 AND level > 10</b>. Tipea:', r:'SELECT * FROM warriors WHERE power * 2 > 150 AND level > 10', opts:['SELECT * FROM warriors WHERE power * 2 > 150 AND level > 10','SELECT * FROM warriors WHERE power * 2 > 150 OR level > 10','SELECT * FROM warriors WHERE power + 2 > 150 AND level > 10','SELECT * FROM players WHERE power * 2 > 150 AND level > 10'], h:'Cuenta + AND', n:3},
  {q:{sqlite:'Saca <b>nickname, (level * level) + 50 AS score</b> de players donde <b>level >= 15</b>. Tipea:',postgres:'Saca <b>nickname, (level ^ 2) + 50 AS score</b> de players donde <b>level >= 15</b>. Tipea:'},
   r:{sqlite:'SELECT nickname, (level * level) + 50 AS score FROM players WHERE level >= 15',postgres:'SELECT nickname, (level ^ 2) + 50 AS score FROM players WHERE level >= 15'},
   opts:{sqlite:['SELECT nickname, (level * level) + 50 AS score FROM players WHERE level >= 15','SELECT nickname, (level ^ 2) + 50 AS score FROM players WHERE level >= 15','SELECT nickname, (level * 2) + 50 AS score FROM players WHERE level >= 15','SELECT nickname, (level * level) + 50 AS score FROM players WHERE level > 15'],postgres:['SELECT nickname, (level ^ 2) + 50 AS score FROM players WHERE level >= 15','SELECT nickname, (level * 2) + 50 AS score FROM players WHERE level >= 15','SELECT nickname, (2 ^ level) + 50 AS score FROM players WHERE level >= 15','SELECT nickname, (level ^ 2) + 50 AS score FROM players WHERE level > 15']},
   h:{sqlite:'level * level',postgres:'level ^ 2'}, n:3},
  {q:'Muestra players donde <b>level % 3 = 0 AND guild IS NOT NULL</b>. Tipea:', r:'SELECT * FROM players WHERE level % 3 = 0 AND guild IS NOT NULL', opts:['SELECT * FROM players WHERE level % 3 = 0 AND guild IS NOT NULL','SELECT * FROM players WHERE level % 3 = 0 AND guild <> NULL','SELECT * FROM players WHERE level % 2 = 0 AND guild IS NOT NULL','SELECT * FROM players WHERE level % 3 = 0 OR guild IS NOT NULL'], h:'% + IS NOT NULL', n:3},
  {q:'Saca <b>nickname, level / 3.0 AS tercio, level % 3 AS resto</b> de players donde <b>level >= 15</b>. Tipea:', r:'SELECT nickname, level / 3.0 AS tercio, level % 3 AS resto FROM players WHERE level >= 15', opts:['SELECT nickname, level / 3.0 AS tercio, level % 3 AS resto FROM players WHERE level >= 15','SELECT nickname, level / 3 AS tercio, level % 3 AS resto FROM players WHERE level >= 15','SELECT nickname, level % 3.0 AS tercio, level / 3 AS resto FROM players WHERE level >= 15','SELECT nickname, level / 3.0 AS tercio FROM players WHERE level >= 15'], h:'Decimal + residuo', n:3},
  {q:"BOSS: Saca <b>nickname, level, (level * 10) + 50 AS score</b> de players donde <b>level >= 15 AND guild IN ('Nova', 'Rex')</b>. Tipea:", r:"SELECT nickname, level, (level * 10) + 50 AS score FROM players WHERE level >= 15 AND guild IN ('Nova', 'Rex')", opts:["SELECT nickname, level, (level * 10) + 50 AS score FROM players WHERE level >= 15 AND guild IN ('Nova', 'Rex')","SELECT nickname, level, (level * 10) + 50 AS score FROM players WHERE level > 15 AND guild IN ('Nova', 'Rex')","SELECT nickname, level, (level + 10) * 50 AS score FROM players WHERE level >= 15 AND guild IN ('Nova', 'Rex')","SELECT nickname, (level * 10) + 50 AS score FROM players WHERE level >= 15 AND guild IN ('Nova', 'Rex')"], h:'BOSS math', n:3}
],
round: [
  {q:'TEORÍA 1/10 - ¿Qué hace ROUND?', r:'Redondea, deja el número sin decimales o con los que le pidas', opts:['Redondea, deja el número sin decimales o con los que le pidas','Corta los decimales sin importar cuánto valgan','Suma todos los números de la columna','Cuenta cuántos decimales tiene el número'], h:'ROUND = redondea'},
  {q:'TEORÍA 2/10 - ¿Cuánto es ROUND(4.6)?', r:'5, porque .6 sube', opts:['5, porque .6 sube','4, porque quita el decimal y ya','4.6, no cambia nada','6, porque redondea al siguiente entero'], h:'.5 o más sube'},
  {q:'TEORÍA 3/10 - ¿Cuánto es ROUND(4.2)?', r:'4, porque .2 baja', opts:['4, porque .2 baja','5, porque siempre sube','4.2, no cambia nada','0, porque el decimal es muy chico'], h:'Menos de .5 baja'},
  {q:'TEORÍA 4/10 - ¿Cómo es la estructura de ROUND?', r:'ROUND(columna, decimales)', opts:['ROUND(columna, decimales)','ROUND decimales, columna','columna ROUND decimales','ROUND[decimales](columna)'], h:'ROUND + paréntesis'},
  {q:'TEORÍA 5/10 - ¿Qué significa el segundo número en ROUND(4.567, 1)?', r:'Cuántos decimales quieres dejar, 1 decimal = 4.6', opts:['Cuántos decimales quieres dejar, 1 decimal = 4.6','Cuántas veces se redondea, queda 4.567','Cuánto se le suma, queda 5.567','Cuántas filas trae, queda 4.567'], h:'2do número = decimales'},
  {q:{sqlite:'TEORÍA 6/10 - ¿Cuál línea está CORRECTA?',postgres:'TEORÍA 6/10 - En Postgres, ¿ROUND(level / 2.0, 0) jala?'},
   r:{sqlite:'SELECT ROUND(4.6);',postgres:'No, truena: ROUND con 2 argumentos solo acepta numeric'},
   opts:{sqlite:['SELECT ROUND(4.6);','SELECT ROUND 4.6;','SELECT 4.6 ROUND;','SELECT ROUND(4.6,);'],postgres:['No, truena: ROUND con 2 argumentos solo acepta numeric','Sí, jala igual que en SQLite','Sí, pero nomás si level es par','No, porque ROUND no existe en Postgres']},
   h:{sqlite:'ROUND con número',postgres:'Hay que convertir a numeric'}},
  {q:{sqlite:'TEORÍA 7/10 - ¿Cuál línea está INCORRECTA?',postgres:'TEORÍA 7/10 - ¿Cuál línea está CORRECTA en Postgres?'},
   r:{sqlite:'SELECT ROUND 4.6;',postgres:'SELECT ROUND((level / 2.0)::numeric, 0) FROM players;'},
   opts:{sqlite:['SELECT ROUND 4.6;','SELECT ROUND(4.6);','SELECT ROUND(4.567, 1);','SELECT ROUND(level / 2.0, 0) FROM players;'],postgres:['SELECT ROUND((level / 2.0)::numeric, 0) FROM players;','SELECT ROUND(level / 2.0, 0) FROM players;','SELECT ROUND(level / 2, 0) FROM players;','SELECT ROUND::numeric(level / 2.0, 0) FROM players;']},
   h:{sqlite:'A ROUND le faltan paréntesis',postgres:'::numeric antes de redondear'}},
  {q:{sqlite:'TEORÍA 8/10 - ¿Cuál línea está CORRECTA pa redondear una división?',postgres:'TEORÍA 8/10 - ¿Cuál línea está CORRECTA pa redondear una división en Postgres?'},
   r:{sqlite:'SELECT ROUND(level / 3.0, 2) FROM players;',postgres:'SELECT ROUND((level / 3.0)::numeric, 2) FROM players;'},
   opts:{sqlite:['SELECT ROUND(level / 3.0, 2) FROM players;','SELECT ROUND(level, 3.0, 2) FROM players;','SELECT ROUND / level / 3.0 FROM players;','SELECT ROUND(level / 3, 2) FROM players;'],postgres:['SELECT ROUND((level / 3.0)::numeric, 2) FROM players;','SELECT ROUND(level / 3.0, 2) FROM players;','SELECT ROUND((level / 3.0)::int, 2) FROM players;','SELECT ROUND(level / 3.0::numeric, 2) FROM players;']},
   h:{sqlite:'Primero divides, luego redondeas',postgres:'::numeric a toda la división'}},
  {q:{sqlite:'TEORÍA 9/10 - ¿Cuál línea está CORRECTA con AS?',postgres:'TEORÍA 9/10 - ¿Cuál línea está CORRECTA con AS en Postgres?'},
   r:{sqlite:'SELECT ROUND(level / 2.0, 1) AS mitad FROM players;',postgres:'SELECT ROUND((level / 2.0)::numeric, 1) AS mitad FROM players;'},
   opts:{sqlite:['SELECT ROUND(level / 2.0, 1) AS mitad FROM players;','SELECT ROUND(level / 2.0, AS mitad, 1) FROM players;','SELECT mitad AS ROUND(level / 2.0, 1) FROM players;','SELECT ROUND(level / 2.0, 1) FROM players AS mitad;'],postgres:['SELECT ROUND((level / 2.0)::numeric, 1) AS mitad FROM players;','SELECT ROUND(level / 2.0, 1) AS mitad FROM players;','SELECT ROUND((level / 2.0), AS mitad, 1) FROM players;','SELECT mitad AS ROUND((level / 2.0)::numeric, 1) FROM players;']},
   h:{sqlite:'ROUND + AS',postgres:'ROUND + ::numeric + AS'}},
  {q:{sqlite:'TEORÍA 10/10 - ¿Cuál línea está INCORRECTA?',postgres:'TEORÍA 10/10 - ¿Cuál línea está INCORRECTA en Postgres?'},
   r:'SELECT ROUND(level / 2.0, AS mitad FROM players;',
   opts:{sqlite:['SELECT ROUND(level / 2.0, AS mitad FROM players;','SELECT ROUND(level / 2.0, 1) AS mitad FROM players;','SELECT ROUND(level / 2.0) FROM players;','SELECT ROUND(4.567, 1);'],postgres:['SELECT ROUND(level / 2.0, AS mitad FROM players;','SELECT ROUND((level / 2.0)::numeric, 1) AS mitad FROM players;','SELECT ROUND(level / 2.0) FROM players;','SELECT ROUND(4.567::numeric, 1);']},
   h:'Le falta el número de decimales'},
  {q:'Saca <b>ROUND(4.567, 1) como redondeo</b>. Tipea:', r:'SELECT ROUND(4.567, 1) AS redondeo', opts:['SELECT ROUND(4.567, 1) AS redondeo','SELECT ROUND(4.567, 2) AS redondeo','SELECT redondeo AS ROUND(4.567, 1)','SELECT ROUND(4.567) AS redondeo'], h:'ROUND(numero, decimales) + AS', n:1},
  {q:'Saca <b>ROUND(4.567, 2) como redondeo</b>. Tipea:', r:'SELECT ROUND(4.567, 2) AS redondeo', opts:['SELECT ROUND(4.567, 2) AS redondeo','SELECT ROUND(4.567, 1) AS redondeo','SELECT ROUND(4.567, 0) AS redondeo','SELECT ROUND(2, 4.567) AS redondeo'], h:'2 decimales', n:1},
  {q:'Saca <b>ROUND(9.876, 0) como redondeo</b>. Tipea:', r:'SELECT ROUND(9.876, 0) AS redondeo', opts:['SELECT ROUND(9.876, 0) AS redondeo','SELECT ROUND(9.876, 1) AS redondeo','SELECT ROUND(9.876, 2) AS redondeo','SELECT ROUND(0, 9.876) AS redondeo'], h:'Sin decimales', n:1},
  {q:'Saca <b>ROUND(9.876, 1) como redondeo</b>. Tipea:', r:'SELECT ROUND(9.876, 1) AS redondeo', opts:['SELECT ROUND(9.876, 1) AS redondeo','SELECT ROUND(9.876, 0) AS redondeo','SELECT ROUND(9.876, 2) AS redondeo','SELECT ROUND(1, 9.876) AS redondeo'], h:'1 decimal', n:1},
  {q:{sqlite:'Saca <b>ROUND(level / 2.0, 0) como mitad</b> de players. Tipea:',postgres:'Saca <b>ROUND((level / 2.0)::numeric, 0) como mitad</b> de players. Tipea:'},
   r:{sqlite:'SELECT ROUND(level / 2.0, 0) AS mitad FROM players',postgres:'SELECT ROUND((level / 2.0)::numeric, 0) AS mitad FROM players'},
   opts:{sqlite:['SELECT ROUND(level / 2.0, 0) AS mitad FROM players','SELECT ROUND(level / 2, 0) AS mitad FROM players','SELECT ROUND(level / 2.0, 1) AS mitad FROM players','SELECT ROUND(2.0 / level, 0) AS mitad FROM players'],postgres:['SELECT ROUND((level / 2.0)::numeric, 0) AS mitad FROM players','SELECT ROUND(level / 2.0, 0) AS mitad FROM players','SELECT ROUND((level / 2)::numeric, 0) AS mitad FROM players','SELECT ROUND((2.0 / level)::numeric, 0) AS mitad FROM players']},
   h:{sqlite:'Divide entre 2.0',postgres:'::numeric o truena'}, n:1},
  {q:{sqlite:'Saca <b>ROUND(level / 3.0, 2) como tercio</b> de players. Tipea:',postgres:'Saca <b>ROUND((level / 3.0)::numeric, 2) como tercio</b> de players. Tipea:'},
   r:{sqlite:'SELECT ROUND(level / 3.0, 2) AS tercio FROM players',postgres:'SELECT ROUND((level / 3.0)::numeric, 2) AS tercio FROM players'},
   opts:{sqlite:['SELECT ROUND(level / 3.0, 2) AS tercio FROM players','SELECT ROUND(level / 3.0, 1) AS tercio FROM players','SELECT ROUND(level / 3, 2) AS tercio FROM players','SELECT ROUND(3.0 / level, 2) AS tercio FROM players'],postgres:['SELECT ROUND((level / 3.0)::numeric, 2) AS tercio FROM players','SELECT ROUND(level / 3.0, 2) AS tercio FROM players','SELECT ROUND((level / 3.0)::numeric, 1) AS tercio FROM players','SELECT ROUND((3.0 / level)::numeric, 2) AS tercio FROM players']},
   h:{sqlite:'ROUND con 2 decimales',postgres:'::numeric o truena'}, n:1},
  {q:'Saca <b>ROUND(level * 1.5, 0) como level_final</b> de players. Tipea:', r:'SELECT ROUND(level * 1.5, 0) AS level_final FROM players', opts:['SELECT ROUND(level * 1.5, 0) AS level_final FROM players','SELECT ROUND(level + 1.5, 0) AS level_final FROM players','SELECT ROUND(level * 1.5, 1) AS level_final FROM players','SELECT level * 1.5 AS level_final FROM players'], h:'ROUND + * + AS', n:1},
  {q:{sqlite:'Saca <b>ROUND(score / 3.0, 2) como tercio</b> de matches. Tipea:',postgres:'Saca <b>ROUND((score / 3.0)::numeric, 2) como tercio</b> de matches. Tipea:'},
   r:{sqlite:'SELECT ROUND(score / 3.0, 2) AS tercio FROM matches',postgres:'SELECT ROUND((score / 3.0)::numeric, 2) AS tercio FROM matches'},
   opts:{sqlite:['SELECT ROUND(score / 3.0, 2) AS tercio FROM matches','SELECT ROUND(score / 3.0, 2) AS tercio FROM players','SELECT ROUND(score / 3, 2) AS tercio FROM matches','SELECT ROUND(score * 3.0, 2) AS tercio FROM matches'],postgres:['SELECT ROUND((score / 3.0)::numeric, 2) AS tercio FROM matches','SELECT ROUND(score / 3.0, 2) AS tercio FROM matches','SELECT ROUND((score / 3.0)::numeric, 2) AS tercio FROM players','SELECT ROUND((score * 3.0)::numeric, 2) AS tercio FROM matches']},
   h:{sqlite:'ROUND + /',postgres:'::numeric o truena'}, n:1},
  {q:'Saca <b>ROUND(power * 1.2, 0) como bonus</b> de warriors. Tipea:', r:'SELECT ROUND(power * 1.2, 0) AS bonus FROM warriors', opts:['SELECT ROUND(power * 1.2, 0) AS bonus FROM warriors','SELECT ROUND(power + 1.2, 0) AS bonus FROM warriors','SELECT ROUND(power * 1.2, 1) AS bonus FROM warriors','SELECT ROUND(level * 1.2, 0) AS bonus FROM warriors'], h:'ROUND + *', n:1},
  {q:{sqlite:'Saca <b>ROUND(level / 4.0, 1) como cuarto</b> de players. Tipea:',postgres:'Saca <b>ROUND((level / 4.0)::numeric, 1) como cuarto</b> de players. Tipea:'},
   r:{sqlite:'SELECT ROUND(level / 4.0, 1) AS cuarto FROM players',postgres:'SELECT ROUND((level / 4.0)::numeric, 1) AS cuarto FROM players'},
   opts:{sqlite:['SELECT ROUND(level / 4.0, 1) AS cuarto FROM players','SELECT ROUND(level / 4.0, 2) AS cuarto FROM players','SELECT ROUND(level * 4.0, 1) AS cuarto FROM players','SELECT ROUND(4.0 / level, 1) AS cuarto FROM players'],postgres:['SELECT ROUND((level / 4.0)::numeric, 1) AS cuarto FROM players','SELECT ROUND(level / 4.0, 1) AS cuarto FROM players','SELECT ROUND((level / 4.0)::numeric, 2) AS cuarto FROM players','SELECT ROUND((4.0 / level)::numeric, 1) AS cuarto FROM players']},
   h:{sqlite:'ROUND + /',postgres:'::numeric o truena'}, n:1},
  {q:'Saca <b>ROUND(power * 0.5, 0) como mitad</b> de warriors. Tipea:', r:'SELECT ROUND(power * 0.5, 0) AS mitad FROM warriors', opts:['SELECT ROUND(power * 0.5, 0) AS mitad FROM warriors','SELECT ROUND(power * 5, 0) AS mitad FROM warriors','SELECT ROUND(power + 0.5, 0) AS mitad FROM warriors','SELECT ROUND(power * 0.5, 1) AS mitad FROM warriors'], h:'ROUND + *', n:1},
  {q:{sqlite:'Saca <b>ROUND(score / 10.0, 1) como puntos</b> de matches. Tipea:',postgres:'Saca <b>ROUND((score / 10.0)::numeric, 1) como puntos</b> de matches. Tipea:'},
   r:{sqlite:'SELECT ROUND(score / 10.0, 1) AS puntos FROM matches',postgres:'SELECT ROUND((score / 10.0)::numeric, 1) AS puntos FROM matches'},
   opts:{sqlite:['SELECT ROUND(score / 10.0, 1) AS puntos FROM matches','SELECT ROUND(score / 10, 1) AS puntos FROM matches','SELECT ROUND(score / 10.0, 0) AS puntos FROM matches','SELECT ROUND(score * 10.0, 1) AS puntos FROM matches'],postgres:['SELECT ROUND((score / 10.0)::numeric, 1) AS puntos FROM matches','SELECT ROUND(score / 10.0, 1) AS puntos FROM matches','SELECT ROUND((score / 10.0)::numeric, 0) AS puntos FROM matches','SELECT ROUND((score * 10.0)::numeric, 1) AS puntos FROM matches']},
   h:{sqlite:'ROUND + /',postgres:'::numeric o truena'}, n:1},
  {q:'Saca <b>ROUND(level * 2.5, 0) como score</b> de gods. Tipea:', r:'SELECT ROUND(level * 2.5, 0) AS score FROM gods', opts:['SELECT ROUND(level * 2.5, 0) AS score FROM gods','SELECT ROUND(level * 2.5, 0) AS score FROM players','SELECT ROUND(level + 2.5, 0) AS score FROM gods','SELECT ROUND(level * 2.5, 2) AS score FROM gods'], h:'ROUND + *', n:1},
  {q:'Saca <b>ROUND(level * 1.1, 1) como bonus</b> de assassins. Tipea:', r:'SELECT ROUND(level * 1.1, 1) AS bonus FROM assassins', opts:['SELECT ROUND(level * 1.1, 1) AS bonus FROM assassins','SELECT ROUND(level * 1.1, 0) AS bonus FROM assassins','SELECT ROUND(level + 1.1, 1) AS bonus FROM assassins','SELECT ROUND(level * 11, 1) AS bonus FROM assassins'], h:'ROUND + *', n:1},
  {q:{sqlite:'Saca <b>nickname, ROUND(level / 2.0, 1) AS mitad</b> de players. Tipea:',postgres:'Saca <b>nickname, ROUND((level / 2.0)::numeric, 1) AS mitad</b> de players. Tipea:'},
   r:{sqlite:'SELECT nickname, ROUND(level / 2.0, 1) AS mitad FROM players',postgres:'SELECT nickname, ROUND((level / 2.0)::numeric, 1) AS mitad FROM players'},
   opts:{sqlite:['SELECT nickname, ROUND(level / 2.0, 1) AS mitad FROM players','SELECT ROUND(level / 2.0, 1) AS mitad FROM players','SELECT nickname, ROUND(level / 2.0, 0) AS mitad FROM players','SELECT nickname, level / 2.0 AS mitad FROM players'],postgres:['SELECT nickname, ROUND((level / 2.0)::numeric, 1) AS mitad FROM players','SELECT nickname, ROUND(level / 2.0, 1) AS mitad FROM players','SELECT ROUND((level / 2.0)::numeric, 1) AS mitad FROM players','SELECT nickname, ROUND((level / 2.0)::numeric, 0) AS mitad FROM players']},
   h:{sqlite:'Columna + ROUND',postgres:'::numeric o truena'}, n:2},
  {q:{sqlite:'Saca <b>nickname, ROUND(power / 3.0, 2) AS tercio</b> de warriors. Tipea:',postgres:'Saca <b>nickname, ROUND((power / 3.0)::numeric, 2) AS tercio</b> de warriors. Tipea:'},
   r:{sqlite:'SELECT nickname, ROUND(power / 3.0, 2) AS tercio FROM warriors',postgres:'SELECT nickname, ROUND((power / 3.0)::numeric, 2) AS tercio FROM warriors'},
   opts:{sqlite:['SELECT nickname, ROUND(power / 3.0, 2) AS tercio FROM warriors','SELECT nickname, ROUND(power / 3.0, 1) AS tercio FROM warriors','SELECT nickname, ROUND(level / 3.0, 2) AS tercio FROM warriors','SELECT ROUND(power / 3.0, 2) AS tercio FROM warriors'],postgres:['SELECT nickname, ROUND((power / 3.0)::numeric, 2) AS tercio FROM warriors','SELECT nickname, ROUND(power / 3.0, 2) AS tercio FROM warriors','SELECT nickname, ROUND((power / 3.0)::numeric, 1) AS tercio FROM warriors','SELECT ROUND((power / 3.0)::numeric, 2) AS tercio FROM warriors']},
   h:{sqlite:'Columna + ROUND',postgres:'::numeric o truena'}, n:2},
  {q:{sqlite:'Saca <b>nickname, ROUND(level / 2.0, 0) AS mitad</b> de players donde <b>level > 10</b>. Tipea:',postgres:'Saca <b>nickname, ROUND((level / 2.0)::numeric, 0) AS mitad</b> de players donde <b>level > 10</b>. Tipea:'},
   r:{sqlite:'SELECT nickname, ROUND(level / 2.0, 0) AS mitad FROM players WHERE level > 10',postgres:'SELECT nickname, ROUND((level / 2.0)::numeric, 0) AS mitad FROM players WHERE level > 10'},
   opts:{sqlite:['SELECT nickname, ROUND(level / 2.0, 0) AS mitad FROM players WHERE level > 10','SELECT nickname, ROUND(level / 2.0, 0) AS mitad FROM players WHERE level < 10','SELECT nickname, ROUND(level / 2.0, 1) AS mitad FROM players WHERE level > 10','SELECT nickname, ROUND(level / 2.0, 0) AS mitad FROM players'],postgres:['SELECT nickname, ROUND((level / 2.0)::numeric, 0) AS mitad FROM players WHERE level > 10','SELECT nickname, ROUND(level / 2.0, 0) AS mitad FROM players WHERE level > 10','SELECT nickname, ROUND((level / 2.0)::numeric, 0) AS mitad FROM players WHERE level < 10','SELECT nickname, ROUND((level / 2.0)::numeric, 1) AS mitad FROM players WHERE level > 10']},
   h:{sqlite:'ROUND + WHERE',postgres:'::numeric o truena'}, n:2},
  {q:{sqlite:'Saca <b>ROUND(power / 2.0, 1) como mitad</b> de warriors donde <b>power > 80</b>. Tipea:',postgres:'Saca <b>ROUND((power / 2.0)::numeric, 1) como mitad</b> de warriors donde <b>power > 80</b>. Tipea:'},
   r:{sqlite:'SELECT ROUND(power / 2.0, 1) AS mitad FROM warriors WHERE power > 80',postgres:'SELECT ROUND((power / 2.0)::numeric, 1) AS mitad FROM warriors WHERE power > 80'},
   opts:{sqlite:['SELECT ROUND(power / 2.0, 1) AS mitad FROM warriors WHERE power > 80','SELECT ROUND(power / 2.0, 1) AS mitad FROM warriors WHERE power < 80','SELECT ROUND(power / 2.0, 0) AS mitad FROM warriors WHERE power > 80','SELECT ROUND(level / 2.0, 1) AS mitad FROM warriors WHERE power > 80'],postgres:['SELECT ROUND((power / 2.0)::numeric, 1) AS mitad FROM warriors WHERE power > 80','SELECT ROUND(power / 2.0, 1) AS mitad FROM warriors WHERE power > 80','SELECT ROUND((power / 2.0)::numeric, 1) AS mitad FROM warriors WHERE power < 80','SELECT ROUND((power / 2.0)::numeric, 0) AS mitad FROM warriors WHERE power > 80']},
   h:{sqlite:'ROUND + / + WHERE',postgres:'::numeric o truena'}, n:2},
  {q:'Saca <b>nickname, ROUND(power * 1.2, 0) AS bonus</b> de warriors donde <b>power > 50</b>. Tipea:', r:'SELECT nickname, ROUND(power * 1.2, 0) AS bonus FROM warriors WHERE power > 50', opts:['SELECT nickname, ROUND(power * 1.2, 0) AS bonus FROM warriors WHERE power > 50','SELECT nickname, ROUND(power * 1.2, 0) AS bonus FROM warriors WHERE power < 50','SELECT nickname, ROUND(power + 1.2, 0) AS bonus FROM warriors WHERE power > 50','SELECT ROUND(power * 1.2, 0) AS bonus FROM warriors WHERE power > 50'], h:'ROUND + * + WHERE', n:2},
  {q:{sqlite:"Saca <b>nickname, ROUND(level / 3.0, 2) AS tercio</b> de players donde <b>guild = 'Nova'</b>. Tipea:",postgres:"Saca <b>nickname, ROUND((level / 3.0)::numeric, 2) AS tercio</b> de players donde <b>guild = 'Nova'</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, ROUND(level / 3.0, 2) AS tercio FROM players WHERE guild = 'Nova'",postgres:"SELECT nickname, ROUND((level / 3.0)::numeric, 2) AS tercio FROM players WHERE guild = 'Nova'"},
   opts:{sqlite:["SELECT nickname, ROUND(level / 3.0, 2) AS tercio FROM players WHERE guild = 'Nova'","SELECT nickname, ROUND(level / 3.0, 2) AS tercio FROM players WHERE nickname = 'Nova'","SELECT nickname, ROUND(level / 3.0, 1) AS tercio FROM players WHERE guild = 'Nova'","SELECT nickname, ROUND(level / 3.0, 2) AS tercio FROM players"],postgres:["SELECT nickname, ROUND((level / 3.0)::numeric, 2) AS tercio FROM players WHERE guild = 'Nova'","SELECT nickname, ROUND(level / 3.0, 2) AS tercio FROM players WHERE guild = 'Nova'","SELECT nickname, ROUND((level / 3.0)::numeric, 2) AS tercio FROM players WHERE nickname = 'Nova'","SELECT nickname, ROUND((level / 3.0)::numeric, 1) AS tercio FROM players WHERE guild = 'Nova'"]},
   h:{sqlite:'ROUND + WHERE',postgres:'::numeric o truena'}, n:2},
  {q:{sqlite:'Saca <b>ROUND(score / 7.0, 2) como promedio</b> de matches donde <b>score > 100</b>. Tipea:',postgres:'Saca <b>ROUND((score / 7.0)::numeric, 2) como promedio</b> de matches donde <b>score > 100</b>. Tipea:'},
   r:{sqlite:'SELECT ROUND(score / 7.0, 2) AS promedio FROM matches WHERE score > 100',postgres:'SELECT ROUND((score / 7.0)::numeric, 2) AS promedio FROM matches WHERE score > 100'},
   opts:{sqlite:['SELECT ROUND(score / 7.0, 2) AS promedio FROM matches WHERE score > 100','SELECT ROUND(score / 7.0, 2) AS promedio FROM matches WHERE score < 100','SELECT ROUND(score / 7, 2) AS promedio FROM matches WHERE score > 100','SELECT ROUND(score * 7.0, 2) AS promedio FROM matches WHERE score > 100'],postgres:['SELECT ROUND((score / 7.0)::numeric, 2) AS promedio FROM matches WHERE score > 100','SELECT ROUND(score / 7.0, 2) AS promedio FROM matches WHERE score > 100','SELECT ROUND((score / 7.0)::numeric, 2) AS promedio FROM matches WHERE score < 100','SELECT ROUND((score * 7.0)::numeric, 2) AS promedio FROM matches WHERE score > 100']},
   h:{sqlite:'ROUND + WHERE',postgres:'::numeric o truena'}, n:2},
  {q:{sqlite:"Saca <b>nickname, ROUND(level / 2.0, 1) AS mitad</b> de players donde <b>guild IN ('Nova', 'Rex')</b>. Tipea:",postgres:"Saca <b>nickname, ROUND((level / 2.0)::numeric, 1) AS mitad</b> de players donde <b>guild IN ('Nova', 'Rex')</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, ROUND(level / 2.0, 1) AS mitad FROM players WHERE guild IN ('Nova', 'Rex')",postgres:"SELECT nickname, ROUND((level / 2.0)::numeric, 1) AS mitad FROM players WHERE guild IN ('Nova', 'Rex')"},
   opts:{sqlite:["SELECT nickname, ROUND(level / 2.0, 1) AS mitad FROM players WHERE guild IN ('Nova', 'Rex')","SELECT nickname, ROUND(level / 2.0, 1) AS mitad FROM players WHERE guild NOT IN ('Nova', 'Rex')","SELECT nickname, ROUND(level / 2.0, 0) AS mitad FROM players WHERE guild IN ('Nova', 'Rex')","SELECT nickname, ROUND(level / 2.0, 1) AS mitad FROM players WHERE nickname IN ('Nova', 'Rex')"],postgres:["SELECT nickname, ROUND((level / 2.0)::numeric, 1) AS mitad FROM players WHERE guild IN ('Nova', 'Rex')","SELECT nickname, ROUND(level / 2.0, 1) AS mitad FROM players WHERE guild IN ('Nova', 'Rex')","SELECT nickname, ROUND((level / 2.0)::numeric, 1) AS mitad FROM players WHERE guild NOT IN ('Nova', 'Rex')","SELECT nickname, ROUND((level / 2.0)::numeric, 0) AS mitad FROM players WHERE guild IN ('Nova', 'Rex')"]},
   h:{sqlite:'ROUND + IN',postgres:'::numeric o truena'}, n:2},
  {q:'Saca <b>nickname, ROUND(level * 0.5, 1) AS mitad</b> de players donde <b>level >= 20</b>. Tipea:', r:'SELECT nickname, ROUND(level * 0.5, 1) AS mitad FROM players WHERE level >= 20', opts:['SELECT nickname, ROUND(level * 0.5, 1) AS mitad FROM players WHERE level >= 20','SELECT nickname, ROUND(level * 0.5, 1) AS mitad FROM players WHERE level > 20','SELECT nickname, ROUND(level * 5, 1) AS mitad FROM players WHERE level >= 20','SELECT nickname, ROUND(level * 0.5, 0) AS mitad FROM players WHERE level >= 20'], h:'ROUND + * + WHERE', n:2},
  {q:{sqlite:'Saca <b>nickname, ROUND((level + 10) / 3.0, 2) AS tercio</b> de players. Tipea:',postgres:'Saca <b>nickname, ROUND(((level + 10) / 3.0)::numeric, 2) AS tercio</b> de players. Tipea:'},
   r:{sqlite:'SELECT nickname, ROUND((level + 10) / 3.0, 2) AS tercio FROM players',postgres:'SELECT nickname, ROUND(((level + 10) / 3.0)::numeric, 2) AS tercio FROM players'},
   opts:{sqlite:['SELECT nickname, ROUND((level + 10) / 3.0, 2) AS tercio FROM players','SELECT nickname, ROUND(level + 10 / 3.0, 2) AS tercio FROM players','SELECT nickname, ROUND((level + 10) / 3.0, 1) AS tercio FROM players','SELECT nickname, ROUND((level * 10) / 3.0, 2) AS tercio FROM players'],postgres:['SELECT nickname, ROUND(((level + 10) / 3.0)::numeric, 2) AS tercio FROM players','SELECT nickname, ROUND((level + 10) / 3.0, 2) AS tercio FROM players','SELECT nickname, ROUND((level + 10 / 3.0)::numeric, 2) AS tercio FROM players','SELECT nickname, ROUND(((level + 10) / 3.0)::numeric, 1) AS tercio FROM players']},
   h:{sqlite:'Paréntesis + ROUND',postgres:'::numeric o truena'}, n:2},
  {q:'Saca <b>nickname, ROUND(level * 1.1, 0) AS bonus</b> de players donde <b>level >= 15</b>. Tipea:', r:'SELECT nickname, ROUND(level * 1.1, 0) AS bonus FROM players WHERE level >= 15', opts:['SELECT nickname, ROUND(level * 1.1, 0) AS bonus FROM players WHERE level >= 15','SELECT nickname, ROUND(level * 1.1, 0) AS bonus FROM players WHERE level > 15','SELECT nickname, ROUND(level + 1.1, 0) AS bonus FROM players WHERE level >= 15','SELECT nickname, ROUND(level * 11, 0) AS bonus FROM players WHERE level >= 15'], h:'ROUND + * + WHERE', n:2},
  {q:{sqlite:'Saca <b>nickname, ROUND(level / 6.0, 2) AS sexto</b> de assassins. Tipea:',postgres:'Saca <b>nickname, ROUND((level / 6.0)::numeric, 2) AS sexto</b> de assassins. Tipea:'},
   r:{sqlite:'SELECT nickname, ROUND(level / 6.0, 2) AS sexto FROM assassins',postgres:'SELECT nickname, ROUND((level / 6.0)::numeric, 2) AS sexto FROM assassins'},
   opts:{sqlite:['SELECT nickname, ROUND(level / 6.0, 2) AS sexto FROM assassins','SELECT nickname, ROUND(level / 6.0, 2) AS sexto FROM players','SELECT nickname, ROUND(level / 6.0, 1) AS sexto FROM assassins','SELECT nickname, ROUND(6.0 / level, 2) AS sexto FROM assassins'],postgres:['SELECT nickname, ROUND((level / 6.0)::numeric, 2) AS sexto FROM assassins','SELECT nickname, ROUND(level / 6.0, 2) AS sexto FROM assassins','SELECT nickname, ROUND((level / 6.0)::numeric, 2) AS sexto FROM players','SELECT nickname, ROUND((6.0 / level)::numeric, 2) AS sexto FROM assassins']},
   h:{sqlite:'ROUND + /',postgres:'::numeric o truena'}, n:2},
  {q:'Saca <b>nickname, ROUND(level * 3.5, 0) AS score</b> de champions. Tipea:', r:'SELECT nickname, ROUND(level * 3.5, 0) AS score FROM champions', opts:['SELECT nickname, ROUND(level * 3.5, 0) AS score FROM champions','SELECT nickname, ROUND(level * 3.5, 0) AS score FROM players','SELECT nickname, ROUND(level + 3.5, 0) AS score FROM champions','SELECT nickname, ROUND(level * 3.5, 1) AS score FROM champions'], h:'ROUND + *', n:2},
  {q:{sqlite:'Saca <b>nickname, ROUND(level / 5.0, 2) AS quinto</b> de champions donde <b>level >= 20</b>. Tipea:',postgres:'Saca <b>nickname, ROUND((level / 5.0)::numeric, 2) AS quinto</b> de champions donde <b>level >= 20</b>. Tipea:'},
   r:{sqlite:'SELECT nickname, ROUND(level / 5.0, 2) AS quinto FROM champions WHERE level >= 20',postgres:'SELECT nickname, ROUND((level / 5.0)::numeric, 2) AS quinto FROM champions WHERE level >= 20'},
   opts:{sqlite:['SELECT nickname, ROUND(level / 5.0, 2) AS quinto FROM champions WHERE level >= 20','SELECT nickname, ROUND(level / 5.0, 2) AS quinto FROM champions WHERE level > 20','SELECT nickname, ROUND(level / 5.0, 1) AS quinto FROM champions WHERE level >= 20','SELECT nickname, ROUND(5.0 / level, 2) AS quinto FROM champions WHERE level >= 20'],postgres:['SELECT nickname, ROUND((level / 5.0)::numeric, 2) AS quinto FROM champions WHERE level >= 20','SELECT nickname, ROUND(level / 5.0, 2) AS quinto FROM champions WHERE level >= 20','SELECT nickname, ROUND((level / 5.0)::numeric, 2) AS quinto FROM champions WHERE level > 20','SELECT nickname, ROUND((5.0 / level)::numeric, 2) AS quinto FROM champions WHERE level >= 20']},
   h:{sqlite:'ROUND + WHERE',postgres:'::numeric o truena'}, n:2},
  {q:{sqlite:"Saca <b>nickname, ROUND(level / 3.0, 2) AS tercio</b> de players donde <b>guild IN ('Nova', 'Rex')</b>. Tipea:",postgres:"Saca <b>nickname, ROUND((level / 3.0)::numeric, 2) AS tercio</b> de players donde <b>guild IN ('Nova', 'Rex')</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, ROUND(level / 3.0, 2) AS tercio FROM players WHERE guild IN ('Nova', 'Rex')",postgres:"SELECT nickname, ROUND((level / 3.0)::numeric, 2) AS tercio FROM players WHERE guild IN ('Nova', 'Rex')"},
   opts:{sqlite:["SELECT nickname, ROUND(level / 3.0, 2) AS tercio FROM players WHERE guild IN ('Nova', 'Rex')","SELECT nickname, ROUND(level / 3.0, 2) AS tercio FROM players WHERE guild NOT IN ('Nova', 'Rex')","SELECT nickname, ROUND(level / 3.0, 1) AS tercio FROM players WHERE guild IN ('Nova', 'Rex')","SELECT nickname, ROUND(level / 3.0, 2) AS tercio FROM players WHERE nickname IN ('Nova', 'Rex')"],postgres:["SELECT nickname, ROUND((level / 3.0)::numeric, 2) AS tercio FROM players WHERE guild IN ('Nova', 'Rex')","SELECT nickname, ROUND(level / 3.0, 2) AS tercio FROM players WHERE guild IN ('Nova', 'Rex')","SELECT nickname, ROUND((level / 3.0)::numeric, 2) AS tercio FROM players WHERE guild NOT IN ('Nova', 'Rex')","SELECT nickname, ROUND((level / 3.0)::numeric, 1) AS tercio FROM players WHERE guild IN ('Nova', 'Rex')"]},
   h:{sqlite:'ROUND + IN',postgres:'::numeric o truena'}, n:3},
  {q:'Saca <b>nickname, ROUND(level * 1.5, 0) AS level_final</b> de players donde <b>level BETWEEN 15 AND 25</b>. Tipea:', r:'SELECT nickname, ROUND(level * 1.5, 0) AS level_final FROM players WHERE level BETWEEN 15 AND 25', opts:['SELECT nickname, ROUND(level * 1.5, 0) AS level_final FROM players WHERE level BETWEEN 15 AND 25','SELECT nickname, ROUND(level * 1.5, 0) AS level_final FROM players WHERE level NOT BETWEEN 15 AND 25','SELECT nickname, ROUND(level * 1.5, 0) AS level_final FROM players WHERE level BETWEEN 25 AND 15','SELECT nickname, ROUND(level + 1.5, 0) AS level_final FROM players WHERE level BETWEEN 15 AND 25'], h:'ROUND + BETWEEN', n:3},
  {q:{sqlite:"Saca <b>nickname, ROUND(level / 2.0, 1) AS mitad</b> de players donde <b>nickname LIKE 'N%' AND level >= 15</b>. Tipea:",postgres:"Saca <b>nickname, ROUND((level / 2.0)::numeric, 1) AS mitad</b> de players donde <b>nickname ILIKE 'n%' AND level >= 15</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, ROUND(level / 2.0, 1) AS mitad FROM players WHERE nickname LIKE 'N%' AND level >= 15",postgres:"SELECT nickname, ROUND((level / 2.0)::numeric, 1) AS mitad FROM players WHERE nickname ILIKE 'n%' AND level >= 15"},
   opts:{sqlite:["SELECT nickname, ROUND(level / 2.0, 1) AS mitad FROM players WHERE nickname LIKE 'N%' AND level >= 15","SELECT nickname, ROUND(level / 2.0, 1) AS mitad FROM players WHERE nickname LIKE '%N' AND level >= 15","SELECT nickname, ROUND(level / 2.0, 1) AS mitad FROM players WHERE nickname LIKE 'N%' OR level >= 15","SELECT nickname, ROUND(level / 2.0, 0) AS mitad FROM players WHERE nickname LIKE 'N%' AND level >= 15"],postgres:["SELECT nickname, ROUND((level / 2.0)::numeric, 1) AS mitad FROM players WHERE nickname ILIKE 'n%' AND level >= 15","SELECT nickname, ROUND(level / 2.0, 1) AS mitad FROM players WHERE nickname ILIKE 'n%' AND level >= 15","SELECT nickname, ROUND((level / 2.0)::numeric, 1) AS mitad FROM players WHERE nickname LIKE 'n%' AND level >= 15","SELECT nickname, ROUND((level / 2.0)::numeric, 1) AS mitad FROM players WHERE nickname ILIKE '%n' AND level >= 15"]},
   h:{sqlite:'ROUND + LIKE',postgres:'ILIKE + ::numeric'}, n:3},
  {q:{sqlite:"Saca <b>nickname, guild, ROUND(level / 3.0, 2) AS tercio</b> de players donde <b>guild NOT IN ('Nova', 'Rex') AND guild IS NOT NULL</b>. Tipea:",postgres:"Saca <b>nickname, guild, ROUND((level / 3.0)::numeric, 2) AS tercio</b> de players donde <b>guild NOT IN ('Nova', 'Rex') AND guild IS NOT NULL</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, guild, ROUND(level / 3.0, 2) AS tercio FROM players WHERE guild NOT IN ('Nova', 'Rex') AND guild IS NOT NULL",postgres:"SELECT nickname, guild, ROUND((level / 3.0)::numeric, 2) AS tercio FROM players WHERE guild NOT IN ('Nova', 'Rex') AND guild IS NOT NULL"},
   opts:{sqlite:["SELECT nickname, guild, ROUND(level / 3.0, 2) AS tercio FROM players WHERE guild NOT IN ('Nova', 'Rex') AND guild IS NOT NULL","SELECT nickname, guild, ROUND(level / 3.0, 2) AS tercio FROM players WHERE guild IN ('Nova', 'Rex') AND guild IS NOT NULL","SELECT nickname, ROUND(level / 3.0, 2) AS tercio FROM players WHERE guild NOT IN ('Nova', 'Rex') AND guild IS NOT NULL","SELECT nickname, guild, ROUND(level / 3.0, 2) AS tercio FROM players WHERE guild NOT IN ('Nova', 'Rex') OR guild IS NOT NULL"],postgres:["SELECT nickname, guild, ROUND((level / 3.0)::numeric, 2) AS tercio FROM players WHERE guild NOT IN ('Nova', 'Rex') AND guild IS NOT NULL","SELECT nickname, guild, ROUND(level / 3.0, 2) AS tercio FROM players WHERE guild NOT IN ('Nova', 'Rex') AND guild IS NOT NULL","SELECT nickname, guild, ROUND((level / 3.0)::numeric, 2) AS tercio FROM players WHERE guild IN ('Nova', 'Rex') AND guild IS NOT NULL","SELECT nickname, ROUND((level / 3.0)::numeric, 2) AS tercio FROM players WHERE guild NOT IN ('Nova', 'Rex') AND guild IS NOT NULL"]},
   h:{sqlite:'ROUND + NOT IN',postgres:'::numeric o truena'}, n:3},
  {q:'Saca <b>nickname, ROUND((power + level) * 1.5, 0) AS total</b> de warriors donde <b>power > 50 AND level >= 10</b>. Tipea:', r:'SELECT nickname, ROUND((power + level) * 1.5, 0) AS total FROM warriors WHERE power > 50 AND level >= 10', opts:['SELECT nickname, ROUND((power + level) * 1.5, 0) AS total FROM warriors WHERE power > 50 AND level >= 10','SELECT nickname, ROUND(power + level * 1.5, 0) AS total FROM warriors WHERE power > 50 AND level >= 10','SELECT nickname, ROUND((power + level) * 1.5, 0) AS total FROM warriors WHERE power > 50 OR level >= 10','SELECT nickname, ROUND((power * level) * 1.5, 0) AS total FROM warriors WHERE power > 50 AND level >= 10'], h:'Paréntesis + ROUND', n:3},
  {q:{sqlite:'Saca <b>nickname, ROUND(level / 7.0, 2) AS septimo</b> de players donde <b>level NOT BETWEEN 10 AND 20</b>. Tipea:',postgres:'Saca <b>nickname, ROUND((level / 7.0)::numeric, 2) AS septimo</b> de players donde <b>level NOT BETWEEN 10 AND 20</b>. Tipea:'},
   r:{sqlite:'SELECT nickname, ROUND(level / 7.0, 2) AS septimo FROM players WHERE level NOT BETWEEN 10 AND 20',postgres:'SELECT nickname, ROUND((level / 7.0)::numeric, 2) AS septimo FROM players WHERE level NOT BETWEEN 10 AND 20'},
   opts:{sqlite:['SELECT nickname, ROUND(level / 7.0, 2) AS septimo FROM players WHERE level NOT BETWEEN 10 AND 20','SELECT nickname, ROUND(level / 7.0, 2) AS septimo FROM players WHERE level BETWEEN 10 AND 20','SELECT nickname, ROUND(level / 7.0, 1) AS septimo FROM players WHERE level NOT BETWEEN 10 AND 20','SELECT nickname, ROUND(7.0 / level, 2) AS septimo FROM players WHERE level NOT BETWEEN 10 AND 20'],postgres:['SELECT nickname, ROUND((level / 7.0)::numeric, 2) AS septimo FROM players WHERE level NOT BETWEEN 10 AND 20','SELECT nickname, ROUND(level / 7.0, 2) AS septimo FROM players WHERE level NOT BETWEEN 10 AND 20','SELECT nickname, ROUND((level / 7.0)::numeric, 2) AS septimo FROM players WHERE level BETWEEN 10 AND 20','SELECT nickname, ROUND((7.0 / level)::numeric, 2) AS septimo FROM players WHERE level NOT BETWEEN 10 AND 20']},
   h:{sqlite:'ROUND + NOT BETWEEN',postgres:'::numeric o truena'}, n:3},
  {q:{sqlite:"Saca <b>nickname, ROUND(level * 10.0 / 3.0, 2) AS score</b> de players donde <b>nickname NOT LIKE '%a'</b>. Tipea:",postgres:"Saca <b>nickname, ROUND((level * 10.0 / 3.0)::numeric, 2) AS score</b> de players donde <b>nickname NOT ILIKE '%a'</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, ROUND(level * 10.0 / 3.0, 2) AS score FROM players WHERE nickname NOT LIKE '%a'",postgres:"SELECT nickname, ROUND((level * 10.0 / 3.0)::numeric, 2) AS score FROM players WHERE nickname NOT ILIKE '%a'"},
   opts:{sqlite:["SELECT nickname, ROUND(level * 10.0 / 3.0, 2) AS score FROM players WHERE nickname NOT LIKE '%a'","SELECT nickname, ROUND(level * 10.0 / 3.0, 2) AS score FROM players WHERE nickname LIKE '%a'","SELECT nickname, ROUND(level * 10 / 3, 2) AS score FROM players WHERE nickname NOT LIKE '%a'","SELECT nickname, ROUND(level * 10.0 / 3.0, 0) AS score FROM players WHERE nickname NOT LIKE '%a'"],postgres:["SELECT nickname, ROUND((level * 10.0 / 3.0)::numeric, 2) AS score FROM players WHERE nickname NOT ILIKE '%a'","SELECT nickname, ROUND(level * 10.0 / 3.0, 2) AS score FROM players WHERE nickname NOT ILIKE '%a'","SELECT nickname, ROUND((level * 10.0 / 3.0)::numeric, 2) AS score FROM players WHERE nickname ILIKE '%a'","SELECT nickname, ROUND((level * 10 / 3)::numeric, 2) AS score FROM players WHERE nickname NOT ILIKE '%a'"]},
   h:{sqlite:'ROUND + NOT LIKE',postgres:'NOT ILIKE + ::numeric'}, n:3},
  {q:{sqlite:"Saca <b>nickname, level, ROUND(level / 2.0, 1) AS mitad</b> de players donde <b>(guild IN ('Nova', 'Rex') OR nickname LIKE 'L%') AND level >= 15</b>. Tipea:",postgres:"Saca <b>nickname, level, ROUND((level / 2.0)::numeric, 1) AS mitad</b> de players donde <b>(guild IN ('Nova', 'Rex') OR nickname ILIKE 'l%') AND level >= 15</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, level, ROUND(level / 2.0, 1) AS mitad FROM players WHERE (guild IN ('Nova', 'Rex') OR nickname LIKE 'L%') AND level >= 15",postgres:"SELECT nickname, level, ROUND((level / 2.0)::numeric, 1) AS mitad FROM players WHERE (guild IN ('Nova', 'Rex') OR nickname ILIKE 'l%') AND level >= 15"},
   opts:{sqlite:["SELECT nickname, level, ROUND(level / 2.0, 1) AS mitad FROM players WHERE (guild IN ('Nova', 'Rex') OR nickname LIKE 'L%') AND level >= 15","SELECT nickname, level, ROUND(level / 2.0, 1) AS mitad FROM players WHERE guild IN ('Nova', 'Rex') OR nickname LIKE 'L%' AND level >= 15","SELECT nickname, level, ROUND(level / 2.0, 1) AS mitad FROM players WHERE (guild IN ('Nova', 'Rex') AND nickname LIKE 'L%') AND level >= 15","SELECT nickname, ROUND(level / 2.0, 1) AS mitad FROM players WHERE (guild IN ('Nova', 'Rex') OR nickname LIKE 'L%') AND level >= 15"],postgres:["SELECT nickname, level, ROUND((level / 2.0)::numeric, 1) AS mitad FROM players WHERE (guild IN ('Nova', 'Rex') OR nickname ILIKE 'l%') AND level >= 15","SELECT nickname, level, ROUND(level / 2.0, 1) AS mitad FROM players WHERE (guild IN ('Nova', 'Rex') OR nickname ILIKE 'l%') AND level >= 15","SELECT nickname, level, ROUND((level / 2.0)::numeric, 1) AS mitad FROM players WHERE guild IN ('Nova', 'Rex') OR nickname ILIKE 'l%' AND level >= 15","SELECT nickname, level, ROUND((level / 2.0)::numeric, 1) AS mitad FROM players WHERE (guild IN ('Nova', 'Rex') AND nickname ILIKE 'l%') AND level >= 15"]},
   h:{sqlite:'Paréntesis + IN + LIKE',postgres:'Paréntesis + IN + ILIKE'}, n:3},
  {q:'Saca <b>nickname, ROUND((level + 5) * 2.5, 0) AS score</b> de players donde <b>level % 2 = 0 AND level BETWEEN 10 AND 25</b>. Tipea:', r:'SELECT nickname, ROUND((level + 5) * 2.5, 0) AS score FROM players WHERE level % 2 = 0 AND level BETWEEN 10 AND 25', opts:['SELECT nickname, ROUND((level + 5) * 2.5, 0) AS score FROM players WHERE level % 2 = 0 AND level BETWEEN 10 AND 25','SELECT nickname, ROUND(level + 5 * 2.5, 0) AS score FROM players WHERE level % 2 = 0 AND level BETWEEN 10 AND 25','SELECT nickname, ROUND((level + 5) * 2.5, 0) AS score FROM players WHERE level % 2 = 1 AND level BETWEEN 10 AND 25','SELECT nickname, ROUND((level + 5) * 2.5, 0) AS score FROM players WHERE level % 2 = 0 OR level BETWEEN 10 AND 25'], h:'Paréntesis + % + BETWEEN', n:3},
  {q:{sqlite:'Saca <b>player_id, ROUND(score / 9.0, 2) AS noveno</b> de matches donde <b>score BETWEEN 100 AND 200</b>. Tipea:',postgres:'Saca <b>player_id, ROUND((score / 9.0)::numeric, 2) AS noveno</b> de matches donde <b>score BETWEEN 100 AND 200</b>. Tipea:'},
   r:{sqlite:'SELECT player_id, ROUND(score / 9.0, 2) AS noveno FROM matches WHERE score BETWEEN 100 AND 200',postgres:'SELECT player_id, ROUND((score / 9.0)::numeric, 2) AS noveno FROM matches WHERE score BETWEEN 100 AND 200'},
   opts:{sqlite:['SELECT player_id, ROUND(score / 9.0, 2) AS noveno FROM matches WHERE score BETWEEN 100 AND 200','SELECT player_id, ROUND(score / 9.0, 2) AS noveno FROM matches WHERE score NOT BETWEEN 100 AND 200','SELECT player_id, ROUND(score / 9, 2) AS noveno FROM matches WHERE score BETWEEN 100 AND 200','SELECT ROUND(score / 9.0, 2) AS noveno FROM matches WHERE score BETWEEN 100 AND 200'],postgres:['SELECT player_id, ROUND((score / 9.0)::numeric, 2) AS noveno FROM matches WHERE score BETWEEN 100 AND 200','SELECT player_id, ROUND(score / 9.0, 2) AS noveno FROM matches WHERE score BETWEEN 100 AND 200','SELECT player_id, ROUND((score / 9.0)::numeric, 2) AS noveno FROM matches WHERE score NOT BETWEEN 100 AND 200','SELECT ROUND((score / 9.0)::numeric, 2) AS noveno FROM matches WHERE score BETWEEN 100 AND 200']},
   h:{sqlite:'ROUND + BETWEEN',postgres:'::numeric o truena'}, n:3},
  {q:{sqlite:"Saca <b>nickname, ROUND((level + 20) / 6.0, 2) AS sexto</b> de gods donde <b>nickname LIKE '%s' AND level BETWEEN 20 AND 40</b>. Tipea:",postgres:"Saca <b>nickname, ROUND(((level + 20) / 6.0)::numeric, 2) AS sexto</b> de gods donde <b>nickname ILIKE '%s' AND level BETWEEN 20 AND 40</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, ROUND((level + 20) / 6.0, 2) AS sexto FROM gods WHERE nickname LIKE '%s' AND level BETWEEN 20 AND 40",postgres:"SELECT nickname, ROUND(((level + 20) / 6.0)::numeric, 2) AS sexto FROM gods WHERE nickname ILIKE '%s' AND level BETWEEN 20 AND 40"},
   opts:{sqlite:["SELECT nickname, ROUND((level + 20) / 6.0, 2) AS sexto FROM gods WHERE nickname LIKE '%s' AND level BETWEEN 20 AND 40","SELECT nickname, ROUND(level + 20 / 6.0, 2) AS sexto FROM gods WHERE nickname LIKE '%s' AND level BETWEEN 20 AND 40","SELECT nickname, ROUND((level + 20) / 6.0, 2) AS sexto FROM gods WHERE nickname LIKE 's%' AND level BETWEEN 20 AND 40","SELECT nickname, ROUND((level + 20) / 6.0, 2) AS sexto FROM gods WHERE nickname LIKE '%s' OR level BETWEEN 20 AND 40"],postgres:["SELECT nickname, ROUND(((level + 20) / 6.0)::numeric, 2) AS sexto FROM gods WHERE nickname ILIKE '%s' AND level BETWEEN 20 AND 40","SELECT nickname, ROUND((level + 20) / 6.0, 2) AS sexto FROM gods WHERE nickname ILIKE '%s' AND level BETWEEN 20 AND 40","SELECT nickname, ROUND((level + 20 / 6.0)::numeric, 2) AS sexto FROM gods WHERE nickname ILIKE '%s' AND level BETWEEN 20 AND 40","SELECT nickname, ROUND(((level + 20) / 6.0)::numeric, 2) AS sexto FROM gods WHERE nickname ILIKE 's%' AND level BETWEEN 20 AND 40"]},
   h:{sqlite:'Paréntesis + LIKE + BETWEEN',postgres:'Paréntesis + ILIKE + BETWEEN'}, n:3},
  {q:{sqlite:"BOSS: Saca <b>nickname, level, guild, ROUND(level / 3.0, 2) AS tercio</b> de players donde <b>(nickname LIKE 'N%' OR nickname LIKE '%a') AND level >= 15 AND guild IN ('Nova', 'Rex')</b>. Tipea:",postgres:"BOSS: Saca <b>nickname, level, guild, ROUND((level / 3.0)::numeric, 2) AS tercio</b> de players donde <b>(nickname ILIKE 'n%' OR nickname ILIKE '%a') AND level >= 15 AND guild IN ('Nova', 'Rex')</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, level, guild, ROUND(level / 3.0, 2) AS tercio FROM players WHERE (nickname LIKE 'N%' OR nickname LIKE '%a') AND level >= 15 AND guild IN ('Nova', 'Rex')",postgres:"SELECT nickname, level, guild, ROUND((level / 3.0)::numeric, 2) AS tercio FROM players WHERE (nickname ILIKE 'n%' OR nickname ILIKE '%a') AND level >= 15 AND guild IN ('Nova', 'Rex')"},
   opts:{sqlite:["SELECT nickname, level, guild, ROUND(level / 3.0, 2) AS tercio FROM players WHERE (nickname LIKE 'N%' OR nickname LIKE '%a') AND level >= 15 AND guild IN ('Nova', 'Rex')","SELECT nickname, level, guild, ROUND(level / 3.0, 2) AS tercio FROM players WHERE nickname LIKE 'N%' OR nickname LIKE '%a' AND level >= 15 AND guild IN ('Nova', 'Rex')","SELECT nickname, level, guild, ROUND(level / 3.0, 1) AS tercio FROM players WHERE (nickname LIKE 'N%' OR nickname LIKE '%a') AND level >= 15 AND guild IN ('Nova', 'Rex')","SELECT nickname, level, ROUND(level / 3.0, 2) AS tercio FROM players WHERE (nickname LIKE 'N%' OR nickname LIKE '%a') AND level >= 15 AND guild IN ('Nova', 'Rex')"],postgres:["SELECT nickname, level, guild, ROUND((level / 3.0)::numeric, 2) AS tercio FROM players WHERE (nickname ILIKE 'n%' OR nickname ILIKE '%a') AND level >= 15 AND guild IN ('Nova', 'Rex')","SELECT nickname, level, guild, ROUND(level / 3.0, 2) AS tercio FROM players WHERE (nickname ILIKE 'n%' OR nickname ILIKE '%a') AND level >= 15 AND guild IN ('Nova', 'Rex')","SELECT nickname, level, guild, ROUND((level / 3.0)::numeric, 2) AS tercio FROM players WHERE nickname ILIKE 'n%' OR nickname ILIKE '%a' AND level >= 15 AND guild IN ('Nova', 'Rex')","SELECT nickname, level, guild, ROUND((level / 3.0)::numeric, 1) AS tercio FROM players WHERE (nickname ILIKE 'n%' OR nickname ILIKE '%a') AND level >= 15 AND guild IN ('Nova', 'Rex')"]},
   h:'BOSS round', n:3}
],
fechas: [
  {q:"TEORÍA 1/10 - ¿Cómo se escribe una fecha en SQL?",r:"Entre comillas y en orden año-mes-día: '2024-01-01'",o:["Entre comillas y en orden año-mes-día: '2024-01-01'","Sin comillas, nomás los números: 2024-01-01","Entre comillas pero día-mes-año: '01-01-2024'","Entre paréntesis: (2024-01-01)"],h:"Fecha con comillas, año primero"},
  {q:{sqlite:"TEORÍA 2/10 - ¿Qué hace strftime con %Y?",
      postgres:"TEORÍA 2/10 - ¿Qué hace EXTRACT(YEAR FROM fecha)?"},
   r:{sqlite:"Saca el año de la fecha, como texto",
      postgres:"Saca el año de la fecha, como número"},
   o:{sqlite:["Saca el año de la fecha, como texto","Saca el mes de la fecha, como texto","Saca el día de la fecha, como texto","Saca la hora de la fecha, como texto"],
      postgres:["Saca el año de la fecha, como número","Saca el mes de la fecha, como número","Saca el día de la fecha, como número","Saca la hora de la fecha, como número"]},
   h:{sqlite:"%Y año", postgres:"EXTRACT YEAR"}},
  {q:{sqlite:"TEORÍA 3/10 - ¿Qué hace strftime con %m?",
      postgres:"TEORÍA 3/10 - ¿Qué hace EXTRACT(MONTH FROM fecha)?"},
   r:{sqlite:"Saca el mes de la fecha, como texto",
      postgres:"Saca el mes de la fecha, como número"},
   o:{sqlite:["Saca el mes de la fecha, como texto","Saca el año de la fecha, como texto","Saca el día de la fecha, como texto","Saca los minutos de la hora, como texto"],
      postgres:["Saca el mes de la fecha, como número","Saca el año de la fecha, como número","Saca el día de la fecha, como número","Saca los minutos de la hora, como número"]},
   h:{sqlite:"%m mes", postgres:"EXTRACT MONTH"}},
  {q:{sqlite:"TEORÍA 4/10 - ¿Qué hace strftime con %d?",
      postgres:"TEORÍA 4/10 - ¿Qué hace EXTRACT(DAY FROM fecha)?"},
   r:{sqlite:"Saca el día del mes, como texto",
      postgres:"Saca el día del mes, como número"},
   o:{sqlite:["Saca el día del mes, como texto","Saca el mes de la fecha, como texto","Saca el año de la fecha, como texto","Saca el nombre del día, como lunes o martes"],
      postgres:["Saca el día del mes, como número","Saca el mes de la fecha, como número","Saca el año de la fecha, como número","Saca el nombre del día, como lunes o martes"]},
   h:{sqlite:"%d día", postgres:"EXTRACT DAY"}},
  {q:"TEORÍA 5/10 - ¿Qué da CURRENT_DATE?",r:"La fecha de hoy, sin la hora",o:["La fecha de hoy, sin la hora","La hora de ahorita, sin la fecha","La fecha y la hora juntas","La fecha de mañana"],h:"CURRENT_DATE"},
  {q:"TEORÍA 6/10 - ¿Qué da CURRENT_TIME?",r:"La hora de ahorita, sin la fecha",o:["La hora de ahorita, sin la fecha","La fecha de hoy, sin la hora","La fecha y la hora juntas","Cuánto tiempo lleva abierta la tabla"],h:"CURRENT_TIME"},
  {q:{sqlite:"TEORÍA 7/10 - ¿Qué da datetime('now')?",
      postgres:"TEORÍA 7/10 - ¿Qué da NOW()?"},
   r:"La fecha y la hora de ahorita, juntas",
   o:["La fecha y la hora de ahorita, juntas","Nomás la fecha de hoy","Nomás la hora de ahorita","La fecha convertida a número de días"],
   h:{sqlite:"datetime('now')", postgres:"NOW()"}},
  {q:{sqlite:"TEORÍA 8/10 - ¿Para qué sirve julianday?",
      postgres:"TEORÍA 8/10 - ¿Cómo sabes cuántos días pasaron desde created_at?"},
   r:{sqlite:"Convierte la fecha a número, pa poder restar y saber cuántos días pasaron",
      postgres:"Restas directo: CURRENT_DATE - created_at y te da los días"},
   o:{sqlite:["Convierte la fecha a número, pa poder restar y saber cuántos días pasaron","Saca el año de una fecha","Escribe la fecha en un formato más bonito","Da la fecha y hora de ahorita"],
      postgres:["Restas directo: CURRENT_DATE - created_at y te da los días","Con julianday, igual que en SQLite","Con strftime y %d","No se puede, las fechas no se restan"]},
   h:{sqlite:"julianday resta días", postgres:"Fecha menos fecha"}},
  {q:"TEORÍA 9/10 - ¿Cuál es el ERROR al comparar una fecha?",r:"Escribirla sin comillas, porque SQL lo toma como una resta: 2024 menos 1 menos 1",o:["Escribirla sin comillas, porque SQL lo toma como una resta: 2024 menos 1 menos 1","Escribirla entre comillas simples","Compararla con mayor que o menor que","Poner primero el año y al final el día"],h:"Sin comillas es resta"},
  {q:{sqlite:"TEORÍA 10/10 - ¿Cuál NO existe en SQLite?",
      postgres:"TEORÍA 10/10 - ¿Cuál NO existe en Postgres?"},
   r:{sqlite:"La función YEAR, esa es de MySQL; en SQLite el año se saca con strftime y %Y",
      postgres:"strftime, esa es de SQLite; en Postgres el año se saca con EXTRACT"},
   o:{sqlite:["La función YEAR, esa es de MySQL; en SQLite el año se saca con strftime y %Y","Sacar el año con strftime y %Y","Pedir la fecha de hoy con CURRENT_DATE","Pedir fecha y hora con datetime('now')"],
      postgres:["strftime, esa es de SQLite; en Postgres el año se saca con EXTRACT","Sacar el año con EXTRACT(YEAR FROM fecha)","Pedir la fecha de hoy con CURRENT_DATE","Pedir fecha y hora con NOW()"]},
   h:{sqlite:"YEAR es MySQL", postgres:"strftime es SQLite"}},
  {q:{sqlite:"Muestra * de matches donde <b>strftime('%Y', fecha) = '2024'</b>. Tipea:",
      postgres:"Muestra * de matches donde <b>EXTRACT(YEAR FROM fecha) = 2024</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM matches WHERE strftime('%Y', fecha) = '2024'",
      postgres:"SELECT * FROM matches WHERE EXTRACT(YEAR FROM fecha) = 2024"},
   h:{sqlite:"%Y", postgres:"EXTRACT YEAR, sin comillas"},n:1},
  {q:{sqlite:"Muestra * de players donde <b>strftime('%Y', created_at) = '2024'</b>. Tipea:",
      postgres:"Muestra * de players donde <b>EXTRACT(YEAR FROM created_at) = 2024</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE strftime('%Y', created_at) = '2024'",
      postgres:"SELECT * FROM players WHERE EXTRACT(YEAR FROM created_at) = 2024"},
   h:{sqlite:"%Y", postgres:"EXTRACT YEAR"},n:1},
  {q:"Muestra * de players donde <b>created_at > '2024-01-01'</b>. Tipea:",r:"SELECT * FROM players WHERE created_at > '2024-01-01'",h:"Comillas",n:1},
  {q:"Muestra * de players donde <b>created_at < '2024-06-01'</b>. Tipea:",r:"SELECT * FROM players WHERE created_at < '2024-06-01'",h:"Comillas",n:1},
  {q:"Muestra * de matches donde <b>fecha > '2024-06-01'</b>. Tipea:",r:"SELECT * FROM matches WHERE fecha > '2024-06-01'",h:"Comillas",n:1},
  {q:"Muestra * de matches donde <b>fecha < '2024-06-01'</b>. Tipea:",r:"SELECT * FROM matches WHERE fecha < '2024-06-01'",h:"Comillas",n:1},
  {q:{sqlite:"Muestra <b>strftime('%Y', created_at) AS ano</b> de players. Tipea:",
      postgres:"Muestra <b>EXTRACT(YEAR FROM created_at) AS ano</b> de players. Tipea:"},
   r:{sqlite:"SELECT strftime('%Y', created_at) AS ano FROM players",
      postgres:"SELECT EXTRACT(YEAR FROM created_at) AS ano FROM players"},
   h:{sqlite:"%Y", postgres:"EXTRACT YEAR"},n:1},
  {q:{sqlite:"Muestra <b>strftime('%m', created_at) AS mes</b> de players. Tipea:",
      postgres:"Muestra <b>EXTRACT(MONTH FROM created_at) AS mes</b> de players. Tipea:"},
   r:{sqlite:"SELECT strftime('%m', created_at) AS mes FROM players",
      postgres:"SELECT EXTRACT(MONTH FROM created_at) AS mes FROM players"},
   h:{sqlite:"%m", postgres:"EXTRACT MONTH"},n:1},
  {q:{sqlite:"Muestra <b>strftime('%d', created_at) AS dia</b> de players. Tipea:",
      postgres:"Muestra <b>EXTRACT(DAY FROM created_at) AS dia</b> de players. Tipea:"},
   r:{sqlite:"SELECT strftime('%d', created_at) AS dia FROM players",
      postgres:"SELECT EXTRACT(DAY FROM created_at) AS dia FROM players"},
   h:{sqlite:"%d", postgres:"EXTRACT DAY"},n:1},
  {q:"Muestra <b>CURRENT_DATE AS hoy</b>. Tipea:",r:"SELECT CURRENT_DATE AS hoy",h:"CURRENT_DATE",n:1},
  {q:"Muestra <b>CURRENT_TIME AS hora</b>. Tipea:",r:"SELECT CURRENT_TIME AS hora",h:"CURRENT_TIME",n:1},
  {q:{sqlite:"Muestra <b>datetime('now') AS ahora</b>. Tipea:",
      postgres:"Muestra <b>NOW() AS ahora</b>. Tipea:"},
   r:{sqlite:"SELECT datetime('now') AS ahora",
      postgres:"SELECT NOW() AS ahora"},
   h:{sqlite:"datetime", postgres:"NOW()"},n:1},
  {q:{sqlite:"Muestra <b>date('now') AS hoy</b>. Tipea:",
      postgres:"Muestra <b>CURRENT_DATE AS hoy</b>. Tipea:"},
   r:{sqlite:"SELECT date('now') AS hoy",
      postgres:"SELECT CURRENT_DATE AS hoy"},
   h:{sqlite:"date", postgres:"CURRENT_DATE"},n:1},
  {q:{sqlite:"Muestra <b>time('now') AS hora</b>. Tipea:",
      postgres:"Muestra <b>CURRENT_TIME AS hora</b>. Tipea:"},
   r:{sqlite:"SELECT time('now') AS hora",
      postgres:"SELECT CURRENT_TIME AS hora"},
   h:{sqlite:"time", postgres:"CURRENT_TIME"},n:1},
  {q:{sqlite:"Muestra <b>nickname, strftime('%Y', created_at) AS ano</b> de players. Tipea:",
      postgres:"Muestra <b>nickname, EXTRACT(YEAR FROM created_at) AS ano</b> de players. Tipea:"},
   r:{sqlite:"SELECT nickname, strftime('%Y', created_at) AS ano FROM players",
      postgres:"SELECT nickname, EXTRACT(YEAR FROM created_at) AS ano FROM players"},
   h:{sqlite:"nickname + %Y", postgres:"nickname + EXTRACT"},n:2},
  {q:{sqlite:"Muestra <b>player_id, strftime('%m', fecha) AS mes</b> de matches. Tipea:",
      postgres:"Muestra <b>player_id, EXTRACT(MONTH FROM fecha) AS mes</b> de matches. Tipea:"},
   r:{sqlite:"SELECT player_id, strftime('%m', fecha) AS mes FROM matches",
      postgres:"SELECT player_id, EXTRACT(MONTH FROM fecha) AS mes FROM matches"},
   h:{sqlite:"player_id + %m", postgres:"player_id + EXTRACT"},n:2},
  {q:{sqlite:"Muestra * de matches donde <b>strftime('%m', fecha) = '01'</b>. Tipea:",
      postgres:"Muestra * de matches donde <b>EXTRACT(MONTH FROM fecha) = 1</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM matches WHERE strftime('%m', fecha) = '01'",
      postgres:"SELECT * FROM matches WHERE EXTRACT(MONTH FROM fecha) = 1"},
   h:{sqlite:"'01' con comillas", postgres:"1 sin comillas"},n:2},
  {q:{sqlite:"Muestra * de matches donde <b>strftime('%m', fecha) = '06'</b>. Tipea:",
      postgres:"Muestra * de matches donde <b>EXTRACT(MONTH FROM fecha) = 6</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM matches WHERE strftime('%m', fecha) = '06'",
      postgres:"SELECT * FROM matches WHERE EXTRACT(MONTH FROM fecha) = 6"},
   h:{sqlite:"'06' con comillas", postgres:"6 sin comillas"},n:2},
  {q:{sqlite:"Muestra * de players donde <b>strftime('%m', created_at) = '12'</b>. Tipea:",
      postgres:"Muestra * de players donde <b>EXTRACT(MONTH FROM created_at) = 12</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE strftime('%m', created_at) = '12'",
      postgres:"SELECT * FROM players WHERE EXTRACT(MONTH FROM created_at) = 12"},
   h:{sqlite:"'12' con comillas", postgres:"12 sin comillas"},n:2},
  {q:{sqlite:"Muestra * de players donde <b>strftime('%d', created_at) = '15'</b>. Tipea:",
      postgres:"Muestra * de players donde <b>EXTRACT(DAY FROM created_at) = 15</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE strftime('%d', created_at) = '15'",
      postgres:"SELECT * FROM players WHERE EXTRACT(DAY FROM created_at) = 15"},
   h:{sqlite:"%d", postgres:"EXTRACT DAY"},n:2},
  {q:{sqlite:"Muestra * de matches donde <b>strftime('%d', fecha) = '15'</b>. Tipea:",
      postgres:"Muestra * de matches donde <b>EXTRACT(DAY FROM fecha) = 15</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM matches WHERE strftime('%d', fecha) = '15'",
      postgres:"SELECT * FROM matches WHERE EXTRACT(DAY FROM fecha) = 15"},
   h:{sqlite:"%d", postgres:"EXTRACT DAY"},n:2},
  {q:"Muestra * de matches donde <b>fecha BETWEEN '2024-01-01' AND '2024-12-31'</b>. Tipea:",r:"SELECT * FROM matches WHERE fecha BETWEEN '2024-01-01' AND '2024-12-31'",h:"BETWEEN",n:2},
  {q:"Muestra * de players donde <b>created_at BETWEEN '2024-01-01' AND '2024-06-30'</b>. Tipea:",r:"SELECT * FROM players WHERE created_at BETWEEN '2024-01-01' AND '2024-06-30'",h:"BETWEEN",n:2},
  {q:{sqlite:"Muestra * de matches donde <b>strftime('%Y', fecha) = '2024' AND score > 100</b>. Tipea:",
      postgres:"Muestra * de matches donde <b>EXTRACT(YEAR FROM fecha) = 2024 AND score > 100</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM matches WHERE strftime('%Y', fecha) = '2024' AND score > 100",
      postgres:"SELECT * FROM matches WHERE EXTRACT(YEAR FROM fecha) = 2024 AND score > 100"},
   h:{sqlite:"%Y + AND", postgres:"EXTRACT + AND"},n:2},
  {q:{sqlite:"Muestra * de players donde <b>strftime('%Y', created_at) = '2024' AND level > 10</b>. Tipea:",
      postgres:"Muestra * de players donde <b>EXTRACT(YEAR FROM created_at) = 2024 AND level > 10</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE strftime('%Y', created_at) = '2024' AND level > 10",
      postgres:"SELECT * FROM players WHERE EXTRACT(YEAR FROM created_at) = 2024 AND level > 10"},
   h:{sqlite:"%Y + AND", postgres:"EXTRACT + AND"},n:2},
  {q:{sqlite:"Muestra <b>nickname, created_at</b> de players donde <b>strftime('%m', created_at) = '01'</b>. Tipea:",
      postgres:"Muestra <b>nickname, created_at</b> de players donde <b>EXTRACT(MONTH FROM created_at) = 1</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, created_at FROM players WHERE strftime('%m', created_at) = '01'",
      postgres:"SELECT nickname, created_at FROM players WHERE EXTRACT(MONTH FROM created_at) = 1"},
   h:{sqlite:"nickname + %m", postgres:"nickname + EXTRACT"},n:2},
  {q:"Muestra <b>player_id, fecha, score</b> de matches donde <b>fecha >= '2024-01-01'</b>. Tipea:",r:"SELECT player_id, fecha, score FROM matches WHERE fecha >= '2024-01-01'",h:"Columnas + fecha",n:2},
  {q:"Muestra * de players donde <b>created_at <= CURRENT_DATE</b>. Tipea:",r:"SELECT * FROM players WHERE created_at <= CURRENT_DATE",h:"CURRENT_DATE",n:2},
  {q:{sqlite:"Muestra <b>nickname, date(created_at) AS dia_registro</b> de players. Tipea:",
      postgres:"Muestra <b>nickname, created_at::date AS dia_registro</b> de players. Tipea:"},
   r:{sqlite:"SELECT nickname, date(created_at) AS dia_registro FROM players",
      postgres:"SELECT nickname, created_at::date AS dia_registro FROM players"},
   h:{sqlite:"date()", postgres:"::date"},n:2},
  {q:{sqlite:"Muestra <b>player_id, date(fecha) AS dia_partida</b> de matches. Tipea:",
      postgres:"Muestra <b>player_id, fecha::date AS dia_partida</b> de matches. Tipea:"},
   r:{sqlite:"SELECT player_id, date(fecha) AS dia_partida FROM matches",
      postgres:"SELECT player_id, fecha::date AS dia_partida FROM matches"},
   h:{sqlite:"date()", postgres:"::date"},n:2},
  {q:{sqlite:"Muestra <b>nickname, strftime('%Y-%m', created_at) AS ano_mes</b> de players. Tipea:",
      postgres:"Muestra <b>nickname, TO_CHAR(created_at, 'YYYY-MM') AS ano_mes</b> de players. Tipea:"},
   r:{sqlite:"SELECT nickname, strftime('%Y-%m', created_at) AS ano_mes FROM players",
      postgres:"SELECT nickname, TO_CHAR(created_at, 'YYYY-MM') AS ano_mes FROM players"},
   h:{sqlite:"%Y-%m", postgres:"TO_CHAR YYYY-MM"},n:2},
  {q:{sqlite:"Muestra <b>nickname, julianday('now') - julianday(created_at) AS dias</b> de players. Tipea:",
      postgres:"Muestra <b>nickname, CURRENT_DATE - created_at AS dias</b> de players. Tipea:"},
   r:{sqlite:"SELECT nickname, julianday('now') - julianday(created_at) AS dias FROM players",
      postgres:"SELECT nickname, CURRENT_DATE - created_at AS dias FROM players"},
   h:{sqlite:"julianday resta", postgres:"Fecha menos fecha"},n:3},
  {q:{sqlite:"Muestra <b>player_id, julianday('now') - julianday(fecha) AS dias</b> de matches. Tipea:",
      postgres:"Muestra <b>player_id, CURRENT_DATE - fecha AS dias</b> de matches. Tipea:"},
   r:{sqlite:"SELECT player_id, julianday('now') - julianday(fecha) AS dias FROM matches",
      postgres:"SELECT player_id, CURRENT_DATE - fecha AS dias FROM matches"},
   h:{sqlite:"julianday resta", postgres:"Fecha menos fecha"},n:3},
  {q:{sqlite:"Muestra <b>nickname, CAST(julianday('now') - julianday(created_at) AS INTEGER) AS dias</b> de players. Tipea:",
      postgres:"Muestra <b>nickname, CURRENT_DATE - created_at AS dias</b> de players, ya sale entero. Tipea:"},
   r:{sqlite:"SELECT nickname, CAST(julianday('now') - julianday(created_at) AS INTEGER) AS dias FROM players",
      postgres:"SELECT nickname, CURRENT_DATE - created_at AS dias FROM players"},
   h:{sqlite:"julianday entero", postgres:"Ya sale entero"},n:3},
  {q:{sqlite:"Muestra * de players donde <b>julianday('now') - julianday(created_at) > 365</b>. Tipea:",
      postgres:"Muestra * de players donde <b>CURRENT_DATE - created_at > 365</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE julianday('now') - julianday(created_at) > 365",
      postgres:"SELECT * FROM players WHERE CURRENT_DATE - created_at > 365"},
   h:"Más de un año",n:3},
  {q:{sqlite:"Muestra <b>strftime('%Y', fecha) AS ano, COUNT(*) AS total</b> de matches GROUP BY <b>ano</b>. Tipea:",
      postgres:"Muestra <b>EXTRACT(YEAR FROM fecha) AS ano, COUNT(*) AS total</b> de matches GROUP BY <b>ano</b>. Tipea:"},
   r:{sqlite:"SELECT strftime('%Y', fecha) AS ano, COUNT(*) AS total FROM matches GROUP BY ano",
      postgres:"SELECT EXTRACT(YEAR FROM fecha) AS ano, COUNT(*) AS total FROM matches GROUP BY ano"},
   h:{sqlite:"%Y + GROUP BY", postgres:"EXTRACT + GROUP BY"},n:3},
  {q:{sqlite:"Muestra <b>strftime('%m', fecha) AS mes, COUNT(*) AS total</b> de matches GROUP BY <b>mes</b> ORDER BY <b>mes ASC</b>. Tipea:",
      postgres:"Muestra <b>EXTRACT(MONTH FROM fecha) AS mes, COUNT(*) AS total</b> de matches GROUP BY <b>mes</b> ORDER BY <b>mes ASC</b>. Tipea:"},
   r:{sqlite:"SELECT strftime('%m', fecha) AS mes, COUNT(*) AS total FROM matches GROUP BY mes ORDER BY mes ASC",
      postgres:"SELECT EXTRACT(MONTH FROM fecha) AS mes, COUNT(*) AS total FROM matches GROUP BY mes ORDER BY mes ASC"},
   h:{sqlite:"%m + GROUP BY", postgres:"EXTRACT + GROUP BY"},n:3},
  {q:"Muestra <b>nickname, created_at</b> de players ORDER BY <b>created_at ASC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT nickname, created_at FROM players ORDER BY created_at ASC LIMIT 5",h:"Los primeros registrados",n:3},
  {q:{sqlite:"BOSS: Muestra <b>nickname, CAST(julianday('now') - julianday(created_at) AS INTEGER) AS dias</b> de players donde <b>strftime('%Y', created_at) = '2024'</b> ORDER BY <b>dias DESC</b>. Tipea:",
      postgres:"BOSS: Muestra <b>nickname, CURRENT_DATE - created_at AS dias</b> de players donde <b>EXTRACT(YEAR FROM created_at) = 2024</b> ORDER BY <b>dias DESC</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, CAST(julianday('now') - julianday(created_at) AS INTEGER) AS dias FROM players WHERE strftime('%Y', created_at) = '2024' ORDER BY dias DESC",
      postgres:"SELECT nickname, CURRENT_DATE - created_at AS dias FROM players WHERE EXTRACT(YEAR FROM created_at) = 2024 ORDER BY dias DESC"},
   h:"BOSS fechas",n:3},
  {q:{sqlite:"Muestra * de players donde <b>strftime('%Y', created_at) = '2023'</b>. Tipea:",
      postgres:"Muestra * de players donde <b>EXTRACT(YEAR FROM created_at) = 2023</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE strftime('%Y', created_at) = '2023'",
      postgres:"SELECT * FROM players WHERE EXTRACT(YEAR FROM created_at) = 2023"},
   h:{sqlite:"%Y", postgres:"EXTRACT YEAR"},n:1},
  {q:"Muestra * de matches donde <b>fecha >= '2024-07-01'</b>. Tipea:",r:"SELECT * FROM matches WHERE fecha >= '2024-07-01'",h:"Comillas",n:1},
  {q:"Muestra <b>nickname, created_at</b> de players donde <b>created_at IS NOT NULL</b>. Tipea:",r:"SELECT nickname, created_at FROM players WHERE created_at IS NOT NULL",h:"IS NOT NULL",n:1},
  {q:"Muestra * de players donde <b>created_at IS NULL</b>. Tipea:",r:"SELECT * FROM players WHERE created_at IS NULL",h:"IS NULL",n:1},
  {q:{sqlite:"Muestra <b>strftime('%w', created_at) AS dia_semana</b> de players. Tipea:",
      postgres:"Muestra <b>EXTRACT(DOW FROM created_at) AS dia_semana</b> de players. Tipea:"},
   r:{sqlite:"SELECT strftime('%w', created_at) AS dia_semana FROM players",
      postgres:"SELECT EXTRACT(DOW FROM created_at) AS dia_semana FROM players"},
   h:{sqlite:"%w domingo 0", postgres:"DOW domingo 0"},n:2},
  {q:{sqlite:"Muestra * de matches donde <b>strftime('%w', fecha) IN ('0','6')</b>, fin de semana. Tipea:",
      postgres:"Muestra * de matches donde <b>EXTRACT(DOW FROM fecha) IN (0, 6)</b>, fin de semana. Tipea:"},
   r:{sqlite:"SELECT * FROM matches WHERE strftime('%w', fecha) IN ('0','6')",
      postgres:"SELECT * FROM matches WHERE EXTRACT(DOW FROM fecha) IN (0, 6)"},
   h:{sqlite:"0 y 6 con comillas", postgres:"0 y 6 sin comillas"},n:2},
  {q:{sqlite:"Muestra <b>nickname, strftime('%Y-%m-%d', created_at) AS fecha_corta</b> de players. Tipea:",
      postgres:"Muestra <b>nickname, TO_CHAR(created_at, 'YYYY-MM-DD') AS fecha_corta</b> de players. Tipea:"},
   r:{sqlite:"SELECT nickname, strftime('%Y-%m-%d', created_at) AS fecha_corta FROM players",
      postgres:"SELECT nickname, TO_CHAR(created_at, 'YYYY-MM-DD') AS fecha_corta FROM players"},
   h:{sqlite:"%Y-%m-%d", postgres:"TO_CHAR"},n:2},
  {q:{sqlite:"Muestra * de players donde <b>date(created_at, '+30 days') < date('now')</b>, registrados hace más de 30 días. Tipea:",
      postgres:"Muestra * de players donde <b>created_at + INTERVAL '30 days' < CURRENT_DATE</b>, registrados hace más de 30 días. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE date(created_at, '+30 days') < date('now')",
      postgres:"SELECT * FROM players WHERE created_at + INTERVAL '30 days' < CURRENT_DATE"},
   h:{sqlite:"+30 days", postgres:"INTERVAL"},n:3},
  {q:{sqlite:"Muestra <b>nickname, date(created_at, '+1 year') AS aniversario</b> de players. Tipea:",
      postgres:"Muestra <b>nickname, created_at + INTERVAL '1 year' AS aniversario</b> de players. Tipea:"},
   r:{sqlite:"SELECT nickname, date(created_at, '+1 year') AS aniversario FROM players",
      postgres:"SELECT nickname, created_at + INTERVAL '1 year' AS aniversario FROM players"},
   h:{sqlite:"+1 year", postgres:"INTERVAL 1 year"},n:2},
  {q:{sqlite:"Muestra <b>nickname, date('now', '-7 days') AS hace_una_semana</b> de players. Tipea:",
      postgres:"Muestra <b>nickname, CURRENT_DATE - INTERVAL '7 days' AS hace_una_semana</b> de players. Tipea:"},
   r:{sqlite:"SELECT nickname, date('now', '-7 days') AS hace_una_semana FROM players",
      postgres:"SELECT nickname, CURRENT_DATE - INTERVAL '7 days' AS hace_una_semana FROM players"},
   h:{sqlite:"-7 days", postgres:"INTERVAL 7 days"},n:2},
  {q:"Muestra <b>MIN(created_at) AS primero, MAX(created_at) AS ultimo</b> de players. Tipea:",r:"SELECT MIN(created_at) AS primero, MAX(created_at) AS ultimo FROM players",h:"MIN y MAX fecha",n:2},
  {q:"Muestra <b>COUNT(*) AS total</b> de players donde <b>created_at >= '2024-01-01'</b>. Tipea:",r:"SELECT COUNT(*) AS total FROM players WHERE created_at >= '2024-01-01'",h:"COUNT + fecha",n:2},
  {q:{sqlite:"Muestra <b>strftime('%m', created_at) AS mes, COUNT(*) AS total</b> de players GROUP BY <b>mes</b> ORDER BY <b>total DESC</b>. Tipea:",
      postgres:"Muestra <b>EXTRACT(MONTH FROM created_at) AS mes, COUNT(*) AS total</b> de players GROUP BY <b>mes</b> ORDER BY <b>total DESC</b>. Tipea:"},
   r:{sqlite:"SELECT strftime('%m', created_at) AS mes, COUNT(*) AS total FROM players GROUP BY mes ORDER BY total DESC",
      postgres:"SELECT EXTRACT(MONTH FROM created_at) AS mes, COUNT(*) AS total FROM players GROUP BY mes ORDER BY total DESC"},
   h:"Mes con más registros",n:3},
  {q:{sqlite:"Muestra * de matches donde <b>strftime('%Y-%m', fecha) = '2024-01'</b>. Tipea:",
      postgres:"Muestra * de matches donde <b>TO_CHAR(fecha, 'YYYY-MM') = '2024-01'</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM matches WHERE strftime('%Y-%m', fecha) = '2024-01'",
      postgres:"SELECT * FROM matches WHERE TO_CHAR(fecha, 'YYYY-MM') = '2024-01'"},
   h:{sqlite:"%Y-%m", postgres:"TO_CHAR"},n:2},
  {q:"Muestra <b>player_id, fecha</b> de matches ORDER BY <b>fecha DESC</b> LIMIT <b>3</b>. Tipea:",r:"SELECT player_id, fecha FROM matches ORDER BY fecha DESC LIMIT 3",h:"Partidas recientes",n:2},
  {q:{sqlite:"Muestra <b>nickname, CAST(julianday('now') - julianday(created_at) AS INTEGER) / 365 AS anos</b> de players. Tipea:",
      postgres:"Muestra <b>nickname, (CURRENT_DATE - created_at) / 365 AS anos</b> de players. Tipea:"},
   r:{sqlite:"SELECT nickname, CAST(julianday('now') - julianday(created_at) AS INTEGER) / 365 AS anos FROM players",
      postgres:"SELECT nickname, (CURRENT_DATE - created_at) / 365 AS anos FROM players"},
   h:"Días entre 365",n:3},
  {q:{sqlite:"Muestra * de players donde <b>strftime('%d', created_at) = '01'</b>, registrados el día 1. Tipea:",
      postgres:"Muestra * de players donde <b>EXTRACT(DAY FROM created_at) = 1</b>, registrados el día 1. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE strftime('%d', created_at) = '01'",
      postgres:"SELECT * FROM players WHERE EXTRACT(DAY FROM created_at) = 1"},
   h:{sqlite:"'01'", postgres:"1"},n:2},
  {q:"Muestra * de matches donde <b>fecha BETWEEN '2024-03-01' AND '2024-03-31'</b> AND <b>score >= 100</b>. Tipea:",r:"SELECT * FROM matches WHERE fecha BETWEEN '2024-03-01' AND '2024-03-31' AND score >= 100",h:"BETWEEN + AND",n:3},
  {q:{sqlite:"Muestra <b>nickname, created_at</b> de players donde <b>strftime('%Y', created_at) = '2024'</b> ORDER BY <b>created_at ASC</b> LIMIT <b>5</b>. Tipea:",
      postgres:"Muestra <b>nickname, created_at</b> de players donde <b>EXTRACT(YEAR FROM created_at) = 2024</b> ORDER BY <b>created_at ASC</b> LIMIT <b>5</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, created_at FROM players WHERE strftime('%Y', created_at) = '2024' ORDER BY created_at ASC LIMIT 5",
      postgres:"SELECT nickname, created_at FROM players WHERE EXTRACT(YEAR FROM created_at) = 2024 ORDER BY created_at ASC LIMIT 5"},
   h:"Primeros del año",n:3},
  {q:{sqlite:"BOSS 2: Muestra <b>strftime('%m', fecha) AS mes, COUNT(*) AS partidas, SUM(score) AS puntos</b> de matches donde <b>strftime('%Y', fecha) = '2024'</b> GROUP BY <b>mes</b> ORDER BY <b>mes ASC</b>. Tipea:",
      postgres:"BOSS 2: Muestra <b>EXTRACT(MONTH FROM fecha) AS mes, COUNT(*) AS partidas, SUM(score) AS puntos</b> de matches donde <b>EXTRACT(YEAR FROM fecha) = 2024</b> GROUP BY <b>mes</b> ORDER BY <b>mes ASC</b>. Tipea:"},
   r:{sqlite:"SELECT strftime('%m', fecha) AS mes, COUNT(*) AS partidas, SUM(score) AS puntos FROM matches WHERE strftime('%Y', fecha) = '2024' GROUP BY mes ORDER BY mes ASC",
      postgres:"SELECT EXTRACT(MONTH FROM fecha) AS mes, COUNT(*) AS partidas, SUM(score) AS puntos FROM matches WHERE EXTRACT(YEAR FROM fecha) = 2024 GROUP BY mes ORDER BY mes ASC"},
   h:"BOSS fechas 2",n:3}
],
groupby: [
  {q:"TEORÍA 1/10 - ¿Qué hace <b>GROUP BY</b>?",r:"Junta las filas que tienen el mismo valor en un grupo",o:["Junta las filas que tienen el mismo valor en un grupo","Ordena las filas de mayor a menor","Filtra las filas que no cumplen una condición","Borra las filas repetidas"],h:"Junta iguales en grupo"},
  {q:"TEORÍA 2/10 - GROUP BY guild_id con COUNT(*) ¿qué da?",r:"Cuántos hay por cada gremio",o:["Cuántos hay por cada gremio","Cuántos hay en total en la tabla","El gremio que tiene más jugadores","La lista de jugadores de cada gremio"],h:"Count por grupo"},
  {q:"TEORÍA 3/10 - ¿Dónde va GROUP BY?",r:"Después de WHERE, antes de ORDER BY",o:["Después de WHERE, antes de ORDER BY","Antes de WHERE, pegado al FROM","Después de ORDER BY, al final","Adentro del SELECT, junto a las columnas"],h:"WHERE, GROUP, ORDER"},
  {q:"TEORÍA 4/10 - ¿Puedes mostrar nickname con GROUP BY guild_id?",r:"No, solo la columna agrupada y funciones",o:["No, solo la columna agrupada y funciones","Sí, sale el nickname del primero de cada grupo","Sí, salen todos los nickname separados por coma","Sí, pero solo si también pones ORDER BY nickname"],h:"Solo grupo + función"},
  {q:"TEORÍA 5/10 - GROUP BY player_id en matches ¿qué agrupa?",r:"Las partidas de cada jugador",o:["Las partidas de cada jugador","Los jugadores que tienen el mismo score","Las partidas del mismo día","Todos los score en un solo grupo"],h:"Partidas por jugador"},
  {q:"TEORÍA 6/10 - ¿SUM(score) con GROUP BY player_id qué da?",r:"El total de puntos de cada jugador",o:["El total de puntos de cada jugador","El total de puntos de todos juntos","Cuántas partidas jugó cada jugador","El score más alto de cada jugador"],h:"SUM por grupo"},
  {q:"TEORÍA 7/10 - ¿AVG(score) con GROUP BY player_id qué da?",r:"El promedio de cada jugador",o:["El promedio de cada jugador","El promedio de todas las partidas juntas","El total de puntos de cada jugador","La partida de en medio de cada jugador"],h:"AVG por grupo"},
  {q:"TEORÍA 8/10 - ¿Cuál está CORRECTA?",r:"SELECT guild_id, COUNT(*) FROM players GROUP BY guild_id;",o:["SELECT guild_id, COUNT(*) FROM players GROUP BY guild_id;","SELECT guild_id, COUNT(*) FROM players GROUP guild_id;","SELECT guild_id, COUNT(*) FROM players BY GROUP guild_id;","SELECT guild_id COUNT(*) FROM players GROUP BY guild_id;"],h:"GROUP BY guild_id"},
  {q:"TEORÍA 9/10 - ¿Cuál está INCORRECTA?",r:"SELECT nickname, COUNT(*) FROM players GROUP BY guild_id;",o:["SELECT nickname, COUNT(*) FROM players GROUP BY guild_id;","SELECT guild_id, COUNT(*) FROM players GROUP BY guild_id;","SELECT guild_id, AVG(level) FROM players GROUP BY guild_id;","SELECT player_id, SUM(score) FROM matches GROUP BY player_id;"],h:"nickname no va"},
  {q:"TEORÍA 10/10 - ¿Cuál está INCORRECTA?",r:"SELECT guild_id, COUNT(*) FROM players ORDER BY guild_id GROUP BY guild_id;",o:["SELECT guild_id, COUNT(*) FROM players ORDER BY guild_id GROUP BY guild_id;","SELECT guild_id, COUNT(*) FROM players GROUP BY guild_id ORDER BY guild_id;","SELECT guild_id, COUNT(*) FROM players WHERE level > 5 GROUP BY guild_id;","SELECT guild_id, COUNT(*) FROM players GROUP BY guild_id LIMIT 3;"],h:"GROUP va antes de ORDER"},
  {q:"Muestra <b>guild_id, COUNT(*) AS total</b> de players GROUP BY <b>guild_id</b>. Tipea:",r:"SELECT guild_id, COUNT(*) AS total FROM players GROUP BY guild_id",h:"GROUP gremio",n:1},
  {q:"Muestra <b>guild_id, COUNT(*) AS total</b> de warriors GROUP BY <b>guild_id</b>. Tipea:",r:"SELECT guild_id, COUNT(*) AS total FROM warriors GROUP BY guild_id",h:"GROUP gremio",n:1},
  {q:"Muestra <b>guild_id, COUNT(*) AS total</b> de assassins GROUP BY <b>guild_id</b>. Tipea:",r:"SELECT guild_id, COUNT(*) AS total FROM assassins GROUP BY guild_id",h:"GROUP gremio",n:1},
  {q:"Muestra <b>player_id, COUNT(*) AS partidas</b> de matches GROUP BY <b>player_id</b>. Tipea:",r:"SELECT player_id, COUNT(*) AS partidas FROM matches GROUP BY player_id",h:"GROUP jugador",n:1},
  {q:"Muestra <b>player_id, SUM(score) AS total</b> de matches GROUP BY <b>player_id</b>. Tipea:",r:"SELECT player_id, SUM(score) AS total FROM matches GROUP BY player_id",h:"SUM por jugador",n:1},
  {q:"Muestra <b>player_id, AVG(score) AS promedio</b> de matches GROUP BY <b>player_id</b>. Tipea:",r:"SELECT player_id, AVG(score) AS promedio FROM matches GROUP BY player_id",h:"AVG por jugador",n:1},
  {q:"Muestra <b>player_id, MAX(score) AS mejor</b> de matches GROUP BY <b>player_id</b>. Tipea:",r:"SELECT player_id, MAX(score) AS mejor FROM matches GROUP BY player_id",h:"MAX por jugador",n:1},
  {q:"Muestra <b>player_id, MIN(score) AS peor</b> de matches GROUP BY <b>player_id</b>. Tipea:",r:"SELECT player_id, MIN(score) AS peor FROM matches GROUP BY player_id",h:"MIN por jugador",n:1},
  {q:"Muestra <b>guild_id, AVG(level) AS promedio</b> de players GROUP BY <b>guild_id</b>. Tipea:",r:"SELECT guild_id, AVG(level) AS promedio FROM players GROUP BY guild_id",h:"AVG por gremio",n:1},
  {q:"Muestra <b>guild_id, SUM(level) AS total</b> de players GROUP BY <b>guild_id</b>. Tipea:",r:"SELECT guild_id, SUM(level) AS total FROM players GROUP BY guild_id",h:"SUM por gremio",n:1},
  {q:"Muestra <b>guild_id, MAX(level) AS mayor</b> de players GROUP BY <b>guild_id</b>. Tipea:",r:"SELECT guild_id, MAX(level) AS mayor FROM players GROUP BY guild_id",h:"MAX por gremio",n:1},
  {q:"Muestra <b>guild_id, AVG(power) AS promedio</b> de warriors GROUP BY <b>guild_id</b>. Tipea:",r:"SELECT guild_id, AVG(power) AS promedio FROM warriors GROUP BY guild_id",h:"AVG power gremio",n:1},
  {q:"Muestra <b>level, COUNT(*) AS total</b> de players GROUP BY <b>level</b>. Tipea:",r:"SELECT level, COUNT(*) AS total FROM players GROUP BY level",h:"GROUP level",n:1},
  {q:"Muestra <b>mentor_id, COUNT(*) AS alumnos</b> de assassins GROUP BY <b>mentor_id</b>. Tipea:",r:"SELECT mentor_id, COUNT(*) AS alumnos FROM assassins GROUP BY mentor_id",h:"GROUP mentor",n:1},
  {q:"Muestra <b>guild_id, COUNT(*) AS total</b> de players donde <b>level > 10</b> GROUP BY <b>guild_id</b>. Tipea:",r:"SELECT guild_id, COUNT(*) AS total FROM players WHERE level > 10 GROUP BY guild_id",h:"WHERE + GROUP",n:2},
  {q:"Muestra <b>player_id, COUNT(*) AS partidas</b> de matches donde <b>score > 100</b> GROUP BY <b>player_id</b>. Tipea:",r:"SELECT player_id, COUNT(*) AS partidas FROM matches WHERE score > 100 GROUP BY player_id",h:"WHERE + GROUP",n:2},
  {q:"Muestra <b>player_id, SUM(score) AS total</b> de matches donde <b>fecha >= '2024-01-01'</b> GROUP BY <b>player_id</b>. Tipea:",r:"SELECT player_id, SUM(score) AS total FROM matches WHERE fecha >= '2024-01-01' GROUP BY player_id",h:"Fecha + GROUP",n:2},
  {q:"Muestra <b>guild_id, COUNT(*) AS total</b> de players GROUP BY <b>guild_id</b> ORDER BY <b>total DESC</b>. Tipea:",r:"SELECT guild_id, COUNT(*) AS total FROM players GROUP BY guild_id ORDER BY total DESC",h:"GROUP + ORDER",n:2},
  {q:"Muestra <b>player_id, SUM(score) AS total</b> de matches GROUP BY <b>player_id</b> ORDER BY <b>total DESC</b>. Tipea:",r:"SELECT player_id, SUM(score) AS total FROM matches GROUP BY player_id ORDER BY total DESC",h:"Ranking puntos",n:2},
  {q:"Muestra <b>player_id, AVG(score) AS promedio</b> de matches GROUP BY <b>player_id</b> ORDER BY <b>promedio DESC</b>. Tipea:",r:"SELECT player_id, AVG(score) AS promedio FROM matches GROUP BY player_id ORDER BY promedio DESC",h:"Ranking promedio",n:2},
  {q:"Muestra <b>guild_id, COUNT(*) AS total</b> de warriors GROUP BY <b>guild_id</b> ORDER BY <b>total DESC</b>. Tipea:",r:"SELECT guild_id, COUNT(*) AS total FROM warriors GROUP BY guild_id ORDER BY total DESC",h:"GROUP + ORDER",n:2},
  {q:"Muestra <b>strftime('%Y', fecha) AS ano, COUNT(*) AS total</b> de matches GROUP BY <b>ano</b>. Tipea:",r:"SELECT strftime('%Y', fecha) AS ano, COUNT(*) AS total FROM matches GROUP BY ano",h:"GROUP año",n:2},
  {q:"Muestra <b>strftime('%m', fecha) AS mes, COUNT(*) AS total</b> de matches GROUP BY <b>mes</b>. Tipea:",r:"SELECT strftime('%m', fecha) AS mes, COUNT(*) AS total FROM matches GROUP BY mes",h:"GROUP mes",n:2},
  {q:"Muestra <b>strftime('%Y', created_at) AS ano, COUNT(*) AS total</b> de players GROUP BY <b>ano</b>. Tipea:",r:"SELECT strftime('%Y', created_at) AS ano, COUNT(*) AS total FROM players GROUP BY ano",h:"GROUP año",n:2},
  {q:"Muestra <b>strftime('%m', fecha) AS mes, SUM(score) AS total</b> de matches GROUP BY <b>mes</b>. Tipea:",r:"SELECT strftime('%m', fecha) AS mes, SUM(score) AS total FROM matches GROUP BY mes",h:"SUM por mes",n:2},
  {q:"Muestra <b>player_id, COUNT(*) AS partidas, SUM(score) AS total</b> de matches GROUP BY <b>player_id</b>. Tipea:",r:"SELECT player_id, COUNT(*) AS partidas, SUM(score) AS total FROM matches GROUP BY player_id",h:"Dos funciones",n:2},
  {q:"Muestra <b>guild_id, COUNT(*) AS total, AVG(level) AS promedio</b> de players GROUP BY <b>guild_id</b>. Tipea:",r:"SELECT guild_id, COUNT(*) AS total, AVG(level) AS promedio FROM players GROUP BY guild_id",h:"Dos funciones",n:2},
  {q:"Muestra <b>player_id, ROUND(AVG(score), 2) AS promedio</b> de matches GROUP BY <b>player_id</b>. Tipea:",r:"SELECT player_id, ROUND(AVG(score), 2) AS promedio FROM matches GROUP BY player_id",h:"ROUND AVG grupo",n:2},
  {q:"Muestra <b>guild_id, ROUND(AVG(level), 1) AS promedio</b> de assassins GROUP BY <b>guild_id</b>. Tipea:",r:"SELECT guild_id, ROUND(AVG(level), 1) AS promedio FROM assassins GROUP BY guild_id",h:"ROUND AVG grupo",n:2},
  {q:"Muestra <b>player_id, COUNT(*) AS partidas</b> de matches GROUP BY <b>player_id</b> ORDER BY <b>partidas DESC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT player_id, COUNT(*) AS partidas FROM matches GROUP BY player_id ORDER BY partidas DESC LIMIT 5",h:"Top 5 activos",n:3},
  {q:"Muestra <b>player_id, SUM(score) AS total</b> de matches GROUP BY <b>player_id</b> ORDER BY <b>total DESC</b> LIMIT <b>3</b>. Tipea:",r:"SELECT player_id, SUM(score) AS total FROM matches GROUP BY player_id ORDER BY total DESC LIMIT 3",h:"Top 3 puntos",n:3},
  {q:"Muestra <b>guild_id, AVG(level) AS promedio</b> de players GROUP BY <b>guild_id</b> ORDER BY <b>promedio DESC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT guild_id, AVG(level) AS promedio FROM players GROUP BY guild_id ORDER BY promedio DESC LIMIT 5",h:"Top gremios",n:3},
  {q:"Muestra <b>player_id, COUNT(*) AS partidas</b> de matches donde <b>strftime('%Y', fecha) = '2024'</b> GROUP BY <b>player_id</b>. Tipea:",r:"SELECT player_id, COUNT(*) AS partidas FROM matches WHERE strftime('%Y', fecha) = '2024' GROUP BY player_id",h:"Año + GROUP",n:3},
  {q:"Muestra <b>guild_id, COUNT(*) AS total</b> de players donde <b>guild_id IS NOT NULL</b> GROUP BY <b>guild_id</b>. Tipea:",r:"SELECT guild_id, COUNT(*) AS total FROM players WHERE guild_id IS NOT NULL GROUP BY guild_id",h:"Sin NULL + GROUP",n:3},
  {q:"Muestra <b>guild_id, level, COUNT(*) AS total</b> de players GROUP BY <b>guild_id, level</b>. Tipea:",r:"SELECT guild_id, level, COUNT(*) AS total FROM players GROUP BY guild_id, level",h:"Doble GROUP",n:3},
  {q:"Muestra <b>player_id, strftime('%Y', fecha) AS ano, COUNT(*) AS partidas</b> de matches GROUP BY <b>player_id, ano</b>. Tipea:",r:"SELECT player_id, strftime('%Y', fecha) AS ano, COUNT(*) AS partidas FROM matches GROUP BY player_id, ano",h:"Doble GROUP",n:3},
  {q:"Muestra <b>mentor_id, AVG(level) AS promedio</b> de assassins GROUP BY <b>mentor_id</b> ORDER BY <b>promedio DESC</b>. Tipea:",r:"SELECT mentor_id, AVG(level) AS promedio FROM assassins GROUP BY mentor_id ORDER BY promedio DESC",h:"Mentor promedio",n:3},
  {q:"Muestra <b>guild_id, SUM(power) AS total</b> de warriors GROUP BY <b>guild_id</b> ORDER BY <b>total DESC</b> LIMIT <b>3</b>. Tipea:",r:"SELECT guild_id, SUM(power) AS total FROM warriors GROUP BY guild_id ORDER BY total DESC LIMIT 3",h:"Top gremios power",n:3},
  {q:"Muestra <b>player_id, MAX(score) AS mejor, MIN(score) AS peor</b> de matches GROUP BY <b>player_id</b>. Tipea:",r:"SELECT player_id, MAX(score) AS mejor, MIN(score) AS peor FROM matches GROUP BY player_id",h:"MAX MIN grupo",n:3},
  {q:"BOSS: Muestra <b>player_id, COUNT(*) AS partidas, SUM(score) AS total, ROUND(AVG(score), 2) AS promedio</b> de matches donde <b>score > 50</b> GROUP BY <b>player_id</b> ORDER BY <b>total DESC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT player_id, COUNT(*) AS partidas, SUM(score) AS total, ROUND(AVG(score), 2) AS promedio FROM matches WHERE score > 50 GROUP BY player_id ORDER BY total DESC LIMIT 5",h:"BOSS GROUP BY",n:3}
],
having: [
  {q:"TEORÍA 1/10 - ¿Qué hace <b>HAVING</b>?",r:"Filtra los grupos ya hechos, después de GROUP BY",o:["Filtra los grupos ya hechos, después de GROUP BY","Filtra las filas antes de agruparlas","Ordena los grupos de mayor a menor","Cuenta cuántas filas hay en cada grupo"],h:"Filtra grupos, no filas"},
  {q:"TEORÍA 2/10 - ¿WHERE o HAVING pa filtrar por COUNT(*)?",r:"HAVING, porque COUNT existe ya agrupado",o:["HAVING, porque COUNT existe ya agrupado","WHERE, porque filtra antes y es más rápido","Cualquiera de los dos jala igual","Ninguno, COUNT no se puede filtrar"],h:"COUNT va en HAVING"},
  {q:"TEORÍA 3/10 - ¿Orden completo?",r:"SELECT - FROM - WHERE - GROUP BY - HAVING - ORDER BY - LIMIT",o:["SELECT - FROM - WHERE - GROUP BY - HAVING - ORDER BY - LIMIT","SELECT - FROM - HAVING - WHERE - GROUP BY - ORDER BY - LIMIT","SELECT - FROM - GROUP BY - WHERE - HAVING - LIMIT - ORDER BY","SELECT - FROM - WHERE - HAVING - GROUP BY - ORDER BY - LIMIT"],h:"Orden completo"},
  {q:"TEORÍA 4/10 - ¿Para qué sirve HAVING COUNT(*) > 2?",r:"Solo grupos con más de 2",o:["Solo grupos con más de 2","Solo filas con más de 2 columnas","Solo los primeros 2 grupos","Borra los grupos de 2 o menos de la tabla"],h:"Grupos grandes"},
  {q:"TEORÍA 5/10 - ¿Se puede WHERE y HAVING juntos?",r:"Sí, WHERE primero, HAVING después de GROUP BY",o:["Sí, WHERE primero, HAVING después de GROUP BY","No, es uno o el otro","Sí, pero HAVING va antes de WHERE","Solo si no usas GROUP BY"],h:"Los dos"},
  {q:"TEORÍA 6/10 - ¿Cuál está CORRECTA?",r:"SELECT guild_id, COUNT(*) FROM warriors GROUP BY guild_id HAVING COUNT(*) > 2;",o:["SELECT guild_id, COUNT(*) FROM warriors GROUP BY guild_id HAVING COUNT(*) > 2;","SELECT guild_id, COUNT(*) FROM warriors HAVING COUNT(*) > 2 GROUP BY guild_id;","SELECT guild_id, COUNT(*) FROM warriors WHERE COUNT(*) > 2 GROUP BY guild_id;","SELECT guild_id, COUNT(*) HAVING COUNT(*) > 2 FROM warriors GROUP BY guild_id;"],h:"HAVING después"},
  {q:"TEORÍA 7/10 - ¿Cuál está INCORRECTA?",r:"SELECT guild_id, COUNT(*) FROM warriors WHERE COUNT(*) > 2 GROUP BY guild_id;",o:["SELECT guild_id, COUNT(*) FROM warriors WHERE COUNT(*) > 2 GROUP BY guild_id;","SELECT guild_id, COUNT(*) FROM warriors GROUP BY guild_id HAVING COUNT(*) > 2;","SELECT guild_id, AVG(power) FROM warriors GROUP BY guild_id HAVING AVG(power) > 60;","SELECT guild_id, COUNT(*) FROM warriors WHERE power > 50 GROUP BY guild_id HAVING COUNT(*) > 1;"],h:"COUNT no va en WHERE"},
  {q:{sqlite:"TEORÍA 8/10 - ¿Cuál está CORRECTA con AVG?",
      postgres:"TEORÍA 8/10 - ¿HAVING total > 1 jala en Postgres si total es alias de COUNT(*)?"},
   r:{sqlite:"SELECT guild_id, AVG(power) FROM warriors GROUP BY guild_id HAVING AVG(power) > 60;",
      postgres:"No, el alias no existe en HAVING, hay que repetir COUNT(*) > 1"},
   o:{sqlite:["SELECT guild_id, AVG(power) FROM warriors GROUP BY guild_id HAVING AVG(power) > 60;","SELECT guild_id, AVG(power) FROM warriors WHERE AVG(power) > 60 GROUP BY guild_id;","SELECT guild_id, AVG(power) FROM warriors GROUP BY guild_id HAVING power > 60;","SELECT guild_id, AVG(power) FROM warriors HAVING AVG(power) > 60 GROUP BY guild_id;"],
      postgres:["No, el alias no existe en HAVING, hay que repetir COUNT(*) > 1","Sí, jala igual que en SQLite","Sí, pero nomás si el alias va en MAYÚSCULAS","Sí, pero nomás con COUNT, no con AVG"]},
   h:{sqlite:"HAVING + AVG", postgres:"Repite el agregado"}},
  {q:"TEORÍA 9/10 - ¿Cuál está CORRECTA con WHERE + HAVING?",r:"SELECT guild_id, COUNT(*) FROM warriors WHERE power > 50 GROUP BY guild_id HAVING COUNT(*) > 1;",o:["SELECT guild_id, COUNT(*) FROM warriors WHERE power > 50 GROUP BY guild_id HAVING COUNT(*) > 1;","SELECT guild_id, COUNT(*) FROM warriors HAVING COUNT(*) > 1 WHERE power > 50 GROUP BY guild_id;","SELECT guild_id, COUNT(*) FROM warriors WHERE COUNT(*) > 1 GROUP BY guild_id HAVING power > 50;","SELECT guild_id, COUNT(*) FROM warriors GROUP BY guild_id WHERE power > 50 HAVING COUNT(*) > 1;"],h:"WHERE + HAVING"},
  {q:"TEORÍA 10/10 - ¿Cuál está INCORRECTA?",r:"SELECT guild_id, COUNT(*) FROM warriors HAVING COUNT(*) > 2;",o:["SELECT guild_id, COUNT(*) FROM warriors HAVING COUNT(*) > 2;","SELECT guild_id, COUNT(*) FROM warriors GROUP BY guild_id HAVING COUNT(*) > 2;","SELECT guild_id, COUNT(*) FROM warriors GROUP BY guild_id HAVING COUNT(*) >= 2;","SELECT guild_id, SUM(power) FROM warriors GROUP BY guild_id HAVING SUM(power) > 100;"],h:"Falta GROUP BY"},
  {q:"Muestra <b>guild_id, COUNT(*)</b> de warriors GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT guild_id, COUNT(*) FROM warriors GROUP BY guild_id HAVING COUNT(*) > 1",h:"HAVING",n:1},
  {q:"Muestra <b>guild_id, COUNT(*)</b> de assassins GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT guild_id, COUNT(*) FROM assassins GROUP BY guild_id HAVING COUNT(*) > 1",h:"HAVING assassins",n:1},
  {q:"Muestra <b>guild_id, COUNT(*)</b> de players GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 2</b>. Tipea:",r:"SELECT guild_id, COUNT(*) FROM players GROUP BY guild_id HAVING COUNT(*) > 2",h:"HAVING",n:1},
  {q:"Muestra <b>guild_id, AVG(power)</b> de warriors GROUP BY <b>guild_id</b> HAVING <b>AVG(power) > 60</b>. Tipea:",r:"SELECT guild_id, AVG(power) FROM warriors GROUP BY guild_id HAVING AVG(power) > 60",h:"HAVING AVG",n:1},
  {q:"Muestra <b>guild_id, AVG(level)</b> de assassins GROUP BY <b>guild_id</b> HAVING <b>AVG(level) > 15</b>. Tipea:",r:"SELECT guild_id, AVG(level) FROM assassins GROUP BY guild_id HAVING AVG(level) > 15",h:"HAVING AVG",n:1},
  {q:"Muestra <b>guild_id, SUM(power)</b> de warriors GROUP BY <b>guild_id</b> HAVING <b>SUM(power) > 150</b>. Tipea:",r:"SELECT guild_id, SUM(power) FROM warriors GROUP BY guild_id HAVING SUM(power) > 150",h:"HAVING SUM",n:1},
  {q:"Muestra <b>guild_id, MAX(power)</b> de warriors GROUP BY <b>guild_id</b> HAVING <b>MAX(power) > 80</b>. Tipea:",r:"SELECT guild_id, MAX(power) FROM warriors GROUP BY guild_id HAVING MAX(power) > 80",h:"HAVING MAX",n:1},
  {q:"Muestra <b>mentor_id, COUNT(*)</b> de assassins GROUP BY <b>mentor_id</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT mentor_id, COUNT(*) FROM assassins GROUP BY mentor_id HAVING COUNT(*) > 1",h:"HAVING mentor",n:1},
  {q:"Muestra <b>player_id, COUNT(*)</b> de matches GROUP BY <b>player_id</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT player_id, COUNT(*) FROM matches GROUP BY player_id HAVING COUNT(*) > 1",h:"HAVING matches",n:1},
  {q:"Muestra <b>player_id, SUM(score)</b> de matches GROUP BY <b>player_id</b> HAVING <b>SUM(score) > 200</b>. Tipea:",r:"SELECT player_id, SUM(score) FROM matches GROUP BY player_id HAVING SUM(score) > 200",h:"HAVING SUM",n:1},
  {q:"Muestra <b>player_id, AVG(score)</b> de matches GROUP BY <b>player_id</b> HAVING <b>AVG(score) > 100</b>. Tipea:",r:"SELECT player_id, AVG(score) FROM matches GROUP BY player_id HAVING AVG(score) > 100",h:"HAVING AVG",n:1},
  {q:"Muestra <b>level, COUNT(*)</b> de players GROUP BY <b>level</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT level, COUNT(*) FROM players GROUP BY level HAVING COUNT(*) > 1",h:"HAVING level",n:1},
  {q:"Muestra <b>guild_id, COUNT(*)</b> de warriors donde <b>power > 50</b> GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT guild_id, COUNT(*) FROM warriors WHERE power > 50 GROUP BY guild_id HAVING COUNT(*) > 1",h:"WHERE + HAVING",n:2},
  {q:"Muestra <b>guild_id, COUNT(*)</b> de assassins donde <b>level > 10</b> GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT guild_id, COUNT(*) FROM assassins WHERE level > 10 GROUP BY guild_id HAVING COUNT(*) > 1",h:"WHERE + HAVING",n:2},
  {q:"Muestra <b>player_id, COUNT(*)</b> de matches donde <b>score > 100</b> GROUP BY <b>player_id</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT player_id, COUNT(*) FROM matches WHERE score > 100 GROUP BY player_id HAVING COUNT(*) > 1",h:"WHERE + HAVING",n:2},
  {q:"Muestra <b>guild_id, COUNT(*) AS total</b> de warriors GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT guild_id, COUNT(*) AS total FROM warriors GROUP BY guild_id HAVING COUNT(*) > 1",h:"HAVING + AS",n:2},
  {q:{sqlite:"Muestra <b>guild_id, COUNT(*) AS total</b> de assassins GROUP BY <b>guild_id</b> HAVING <b>total > 1</b>. Tipea:",
      postgres:"Muestra <b>guild_id, COUNT(*) AS total</b> de assassins GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 1</b>, sin usar el alias. Tipea:"},
   r:{sqlite:"SELECT guild_id, COUNT(*) AS total FROM assassins GROUP BY guild_id HAVING total > 1",
      postgres:"SELECT guild_id, COUNT(*) AS total FROM assassins GROUP BY guild_id HAVING COUNT(*) > 1"},
   h:{sqlite:"HAVING alias", postgres:"Repite COUNT(*)"},n:2},
  {q:"Muestra <b>guild_id, COUNT(*)</b> de warriors GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) BETWEEN 2 AND 10</b>. Tipea:",r:"SELECT guild_id, COUNT(*) FROM warriors GROUP BY guild_id HAVING COUNT(*) BETWEEN 2 AND 10",h:"HAVING BETWEEN",n:2},
  {q:"Muestra <b>guild_id, COUNT(*)</b> de warriors GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 1 AND AVG(power) > 50</b>. Tipea:",r:"SELECT guild_id, COUNT(*) FROM warriors GROUP BY guild_id HAVING COUNT(*) > 1 AND AVG(power) > 50",h:"HAVING + AND",n:2},
  {q:"Muestra <b>guild_id, COUNT(*)</b> de assassins GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 1 AND AVG(level) > 15</b>. Tipea:",r:"SELECT guild_id, COUNT(*) FROM assassins GROUP BY guild_id HAVING COUNT(*) > 1 AND AVG(level) > 15",h:"HAVING + AND",n:2},
  {q:"Muestra <b>guild_id, COUNT(*) AS total, AVG(level) AS prom</b> de players GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 2</b>. Tipea:",r:"SELECT guild_id, COUNT(*) AS total, AVG(level) AS prom FROM players GROUP BY guild_id HAVING COUNT(*) > 2",h:"2 agregados",n:2},
  {q:"Muestra <b>player_id, COUNT(*) AS partidas, SUM(score) AS total</b> de matches GROUP BY <b>player_id</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT player_id, COUNT(*) AS partidas, SUM(score) AS total FROM matches GROUP BY player_id HAVING COUNT(*) > 1",h:"2 agregados",n:2},
  {q:"Muestra <b>guild_id, COUNT(*), AVG(power)</b> de warriors GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT guild_id, COUNT(*), AVG(power) FROM warriors GROUP BY guild_id HAVING COUNT(*) > 1",h:"2 agregados",n:2},
  {q:"Muestra <b>guild_id, COUNT(*)</b> de assassins GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) = 1</b>. Tipea:",r:"SELECT guild_id, COUNT(*) FROM assassins GROUP BY guild_id HAVING COUNT(*) = 1",h:"HAVING =",n:2},
  {q:"Muestra <b>guild_id, SUM(level)</b> de assassins GROUP BY <b>guild_id</b> HAVING <b>SUM(level) > 50</b>. Tipea:",r:"SELECT guild_id, SUM(level) FROM assassins GROUP BY guild_id HAVING SUM(level) > 50",h:"HAVING SUM",n:2},
  {q:"Muestra <b>player_id, MAX(score)</b> de matches GROUP BY <b>player_id</b> HAVING <b>MAX(score) > 150</b>. Tipea:",r:"SELECT player_id, MAX(score) FROM matches GROUP BY player_id HAVING MAX(score) > 150",h:"HAVING MAX",n:2},
  {q:"Muestra <b>mentor_id, AVG(level)</b> de assassins GROUP BY <b>mentor_id</b> HAVING <b>AVG(level) > 10</b>. Tipea:",r:"SELECT mentor_id, AVG(level) FROM assassins GROUP BY mentor_id HAVING AVG(level) > 10",h:"HAVING mentor",n:2},
  {q:"Muestra <b>guild_id, COUNT(*)</b> de warriors GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 1</b> ORDER BY <b>COUNT(*) DESC</b>. Tipea:",r:"SELECT guild_id, COUNT(*) FROM warriors GROUP BY guild_id HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC",h:"HAVING + ORDER",n:3},
  {q:"Muestra <b>guild_id, AVG(power) AS prom</b> de warriors GROUP BY <b>guild_id</b> HAVING <b>AVG(power) > 60</b> ORDER BY <b>prom DESC</b>. Tipea:",r:"SELECT guild_id, AVG(power) AS prom FROM warriors GROUP BY guild_id HAVING AVG(power) > 60 ORDER BY prom DESC",h:"HAVING + ORDER",n:3},
  {q:"Muestra <b>mentor_id, COUNT(*) AS alumnos</b> de assassins GROUP BY <b>mentor_id</b> HAVING <b>COUNT(*) > 1</b> ORDER BY <b>alumnos DESC</b>. Tipea:",r:"SELECT mentor_id, COUNT(*) AS alumnos FROM assassins GROUP BY mentor_id HAVING COUNT(*) > 1 ORDER BY alumnos DESC",h:"Mentor + ORDER",n:3},
  {q:"Muestra <b>guild_id, AVG(level) AS prom</b> de players GROUP BY <b>guild_id</b> HAVING <b>AVG(level) > 10</b> ORDER BY <b>prom DESC</b>. Tipea:",r:"SELECT guild_id, AVG(level) AS prom FROM players GROUP BY guild_id HAVING AVG(level) > 10 ORDER BY prom DESC",h:"HAVING + ORDER",n:3},
  {q:{sqlite:"Muestra <b>strftime('%Y', fecha) AS ano, COUNT(*) AS total</b> de matches GROUP BY <b>ano</b> HAVING <b>COUNT(*) > 5</b>. Tipea:",
      postgres:"Muestra <b>EXTRACT(YEAR FROM fecha) AS ano, COUNT(*) AS total</b> de matches GROUP BY <b>ano</b> HAVING <b>COUNT(*) > 5</b>. Tipea:"},
   r:{sqlite:"SELECT strftime('%Y', fecha) AS ano, COUNT(*) AS total FROM matches GROUP BY ano HAVING COUNT(*) > 5",
      postgres:"SELECT EXTRACT(YEAR FROM fecha) AS ano, COUNT(*) AS total FROM matches GROUP BY ano HAVING COUNT(*) > 5"},
   h:{sqlite:"Fecha + HAVING", postgres:"EXTRACT + HAVING"},n:3},
  {q:{sqlite:"Muestra <b>guild_id, COUNT(*) AS total</b> de warriors GROUP BY <b>guild_id</b> HAVING <b>total > 1</b> ORDER BY <b>total DESC</b> LIMIT <b>3</b>. Tipea:",
      postgres:"Muestra <b>guild_id, COUNT(*) AS total</b> de warriors GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 1</b> ORDER BY <b>total DESC</b> LIMIT <b>3</b>. Tipea:"},
   r:{sqlite:"SELECT guild_id, COUNT(*) AS total FROM warriors GROUP BY guild_id HAVING total > 1 ORDER BY total DESC LIMIT 3",
      postgres:"SELECT guild_id, COUNT(*) AS total FROM warriors GROUP BY guild_id HAVING COUNT(*) > 1 ORDER BY total DESC LIMIT 3"},
   h:{sqlite:"HAVING + ORDER + LIMIT", postgres:"Alias sí en ORDER BY"},n:3},
  {q:"Muestra <b>guild_id, level, COUNT(*)</b> de assassins GROUP BY <b>guild_id, level</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT guild_id, level, COUNT(*) FROM assassins GROUP BY guild_id, level HAVING COUNT(*) > 1",h:"GROUP doble",n:3},
  {q:"Muestra <b>guild_id, COUNT(DISTINCT nickname)</b> de assassins GROUP BY <b>guild_id</b> HAVING <b>COUNT(DISTINCT nickname) > 1</b>. Tipea:",r:"SELECT guild_id, COUNT(DISTINCT nickname) FROM assassins GROUP BY guild_id HAVING COUNT(DISTINCT nickname) > 1",h:"DISTINCT + HAVING",n:3},
  {q:{sqlite:"Muestra <b>player_id, SUM(score) AS total</b> de matches GROUP BY <b>player_id</b> HAVING <b>total > 200</b> ORDER BY <b>total DESC</b> LIMIT <b>5</b>. Tipea:",
      postgres:"Muestra <b>player_id, SUM(score) AS total</b> de matches GROUP BY <b>player_id</b> HAVING <b>SUM(score) > 200</b> ORDER BY <b>total DESC</b> LIMIT <b>5</b>. Tipea:"},
   r:{sqlite:"SELECT player_id, SUM(score) AS total FROM matches GROUP BY player_id HAVING total > 200 ORDER BY total DESC LIMIT 5",
      postgres:"SELECT player_id, SUM(score) AS total FROM matches GROUP BY player_id HAVING SUM(score) > 200 ORDER BY total DESC LIMIT 5"},
   h:{sqlite:"HAVING + ORDER + LIMIT", postgres:"Repite SUM(score)"},n:3},
  {q:"Muestra <b>guild_id, COUNT(*) AS total, AVG(level) AS prom</b> de players donde <b>level > 10</b> GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 2 AND AVG(level) > 15</b> ORDER BY <b>total DESC</b> LIMIT <b>3</b>. Tipea:",r:"SELECT guild_id, COUNT(*) AS total, AVG(level) AS prom FROM players WHERE level > 10 GROUP BY guild_id HAVING COUNT(*) > 2 AND AVG(level) > 15 ORDER BY total DESC LIMIT 3",h:"WHERE + HAVING + AND",n:3},
  {q:"Muestra <b>player_id, COUNT(*) AS partidas, SUM(score) AS total</b> de matches GROUP BY <b>player_id</b> HAVING <b>COUNT(*) BETWEEN 2 AND 5 AND SUM(score) > 300</b> ORDER BY <b>total DESC</b>. Tipea:",r:"SELECT player_id, COUNT(*) AS partidas, SUM(score) AS total FROM matches GROUP BY player_id HAVING COUNT(*) BETWEEN 2 AND 5 AND SUM(score) > 300 ORDER BY total DESC",h:"BETWEEN + AND",n:3},
  {q:"Muestra <b>mentor_id, COUNT(*) AS alumnos, MAX(level) AS maximo</b> de assassins donde <b>level > 10</b> GROUP BY <b>mentor_id</b> HAVING <b>COUNT(*) > 1 AND MAX(level) > 20</b> ORDER BY <b>alumnos DESC</b> LIMIT <b>3</b>. Tipea:",r:"SELECT mentor_id, COUNT(*) AS alumnos, MAX(level) AS maximo FROM assassins WHERE level > 10 GROUP BY mentor_id HAVING COUNT(*) > 1 AND MAX(level) > 20 ORDER BY alumnos DESC LIMIT 3",h:"Mentor + MAX",n:3},
  {q:"BOSS: Muestra <b>guild_id, COUNT(*) AS total, AVG(power) AS prom</b> de warriors donde <b>power > 50</b> GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 1 AND AVG(power) > 60</b> ORDER BY <b>prom DESC</b>. Tipea:",r:"SELECT guild_id, COUNT(*) AS total, AVG(power) AS prom FROM warriors WHERE power > 50 GROUP BY guild_id HAVING COUNT(*) > 1 AND AVG(power) > 60 ORDER BY prom DESC",h:"BOSS HAVING",n:3}
],
texto: [
  {q:"TEORÍA 1/10 - ¿Qué hace <b>UPPER</b>?",r:"Convierte el texto a MAYÚSCULAS",o:["Convierte el texto a MAYÚSCULAS","Convierte el texto a minúsculas","Cuenta cuántas letras tiene el texto","Quita los espacios de los lados del texto"],h:"UPPER = MAYÚSCULAS"},
  {q:"TEORÍA 2/10 - ¿Qué hace <b>LOWER</b>?",r:"Convierte el texto a minúsculas",o:["Convierte el texto a minúsculas","Convierte el texto a MAYÚSCULAS","Cuenta cuántas letras tiene el texto","Corta el texto y deja nomás el inicio"],h:"LOWER = minúsculas"},
  {q:"TEORÍA 3/10 - ¿Qué hace <b>LENGTH</b>?",r:"Cuenta cuántas letras o caracteres tiene el texto",o:["Cuenta cuántas letras o caracteres tiene el texto","Convierte el texto a MAYÚSCULAS","Quita los espacios de los lados del texto","Une dos textos en uno solo"],h:"LENGTH = largo"},
  {q:{sqlite:"TEORÍA 4/10 - ¿Cómo se unen dos textos en SQLite?",
      postgres:"TEORÍA 4/10 - ¿Cómo se unen dos textos en Postgres?"},
   r:{sqlite:"Con el símbolo || entre los dos textos",
      postgres:"Con || o con CONCAT, los dos jalan"},
   o:{sqlite:["Con el símbolo || entre los dos textos","Con el signo + entre los dos textos","Con la función CONCAT","Con una coma entre los dos textos"],
      postgres:["Con || o con CONCAT, los dos jalan","Nomás con el signo +","Nomás con una coma","No se pueden unir textos"]},
   h:{sqlite:"|| une, CONCAT no existe en SQLite", postgres:"|| y CONCAT"}},
  {q:"TEORÍA 5/10 - ¿Qué hace <b>TRIM</b>?",r:"Quita los espacios sobrantes de los lados del texto",o:["Quita los espacios sobrantes de los lados del texto","Quita todas las letras repetidas del texto","Corta el texto a la mitad","Convierte el texto a minúsculas"],h:"TRIM = quita espacios"},
  {q:"TEORÍA 6/10 - ¿Qué hace SUBSTR con 1 y 3, o sea empezar en 1 y tomar 3?",r:"Saca las primeras 3 letras del texto",o:["Saca las primeras 3 letras del texto","Saca las últimas 3 letras del texto","Borra las primeras 3 letras y deja el resto","Repite el texto 3 veces"],h:"SUBSTR corta"},
  {q:{sqlite:"TEORÍA 7/10 - ¿Cómo se usa bien una función de texto como UPPER?",
      postgres:"TEORÍA 7/10 - ¿Qué pasa si unes nickname || guild y guild es NULL?"},
   r:{sqlite:"El nombre de la función y la columna entre paréntesis",
      postgres:"Todo sale NULL, el NULL se come el texto completo"},
   o:{sqlite:["El nombre de la función y la columna entre paréntesis","El nombre de la función y la columna sin paréntesis, nomás separados por un espacio","La columna primero y la función después, entre paréntesis","La función entre comillas y la columna sin nada"],
      postgres:["Todo sale NULL, el NULL se come el texto completo","Sale nomás el nickname","Sale el nickname con un espacio al final","Truena la consulta"]},
   h:{sqlite:"Función + paréntesis", postgres:"|| con NULL da NULL"}},
  {q:{sqlite:"TEORÍA 8/10 - ¿Cuál es el ERROR al usar UPPER?",
      postgres:"TEORÍA 8/10 - ¿Cómo unes nickname y guild sin que un NULL te borre todo?"},
   r:{sqlite:"Escribir la función sin paréntesis, nomás el nombre y luego la columna",
      postgres:"Con CONCAT(nickname, guild), CONCAT ignora los NULL"},
   o:{sqlite:["Escribir la función sin paréntesis, nomás el nombre y luego la columna","Escribir la función en MAYÚSCULAS","Usar UPPER en una columna de texto","Poner la columna entre los paréntesis de la función"],
      postgres:["Con CONCAT(nickname, guild), CONCAT ignora los NULL","Con nickname + guild","Con nickname, guild nomás separados por coma","No se puede, siempre sale NULL"]},
   h:{sqlite:"A UPPER le faltan paréntesis", postgres:"CONCAT ignora NULL"}},
  {q:"TEORÍA 9/10 - ¿Para qué juntas LOWER con LIKE?",r:"Pa buscar sin importar si el texto está en mayúsculas o minúsculas",o:["Pa buscar sin importar si el texto está en mayúsculas o minúsculas","Pa ordenar los resultados de la A a la Z","Pa contar cuántos textos empiezan con esa letra","Pa convertir el resultado a MAYÚSCULAS"],h:"LOWER + LIKE"},
  {q:{sqlite:"TEORÍA 10/10 - ¿Cuál NO existe en SQLite?",
      postgres:"TEORÍA 10/10 - ¿Cuál NO existe en Postgres?"},
   r:{sqlite:"La función CONCAT, esa es de MySQL; en SQLite se une con ||",
      postgres:"La función INSTR, esa es de SQLite; en Postgres es POSITION o STRPOS"},
   o:{sqlite:["La función CONCAT, esa es de MySQL; en SQLite se une con ||","Unir dos textos con el símbolo ||","Convertir a MAYÚSCULAS con UPPER","Contar letras con LENGTH"],
      postgres:["La función INSTR, esa es de SQLite; en Postgres es POSITION o STRPOS","Unir dos textos con CONCAT","Convertir a MAYÚSCULAS con UPPER","Contar letras con LENGTH"]},
   h:{sqlite:"CONCAT es MySQL, aquí es ||", postgres:"INSTR es SQLite"}},
  {q:"Muestra <b>UPPER(nickname)</b> de players. Tipea:",r:"SELECT UPPER(nickname) FROM players",h:"UPPER",n:1},
  {q:"Muestra <b>LOWER(nickname)</b> de players. Tipea:",r:"SELECT LOWER(nickname) FROM players",h:"LOWER",n:1},
  {q:"Muestra <b>UPPER(nickname)</b> de warriors. Tipea:",r:"SELECT UPPER(nickname) FROM warriors",h:"UPPER",n:1},
  {q:"Muestra <b>LOWER(nickname)</b> de assassins. Tipea:",r:"SELECT LOWER(nickname) FROM assassins",h:"LOWER",n:1},
  {q:{sqlite:"Muestra <b>UPPER(nickname)</b> de champions. Tipea:",
      postgres:"Muestra <b>INITCAP(nickname)</b> de champions. Tipea:"},
   r:{sqlite:"SELECT UPPER(nickname) FROM champions",
      postgres:"SELECT INITCAP(nickname) FROM champions"},
   h:{sqlite:"UPPER", postgres:"INITCAP primera mayúscula"},n:1},
  {q:"Muestra <b>UPPER(nickname)</b> de gods. Tipea:",r:"SELECT UPPER(nickname) FROM gods",h:"UPPER",n:1},
  {q:"Muestra <b>TRIM(nickname)</b> de players. Tipea:",r:"SELECT TRIM(nickname) FROM players",h:"TRIM",n:1},
  {q:"Muestra <b>SUBSTR(nickname, 1, 3)</b> de players. Tipea:",r:"SELECT SUBSTR(nickname, 1, 3) FROM players",h:"SUBSTR",n:1},
  {q:"Muestra <b>nickname, LENGTH(nickname)</b> de players. Tipea:",r:"SELECT nickname, LENGTH(nickname) FROM players",h:"LENGTH",n:1},
  {q:"Muestra <b>nickname, LENGTH(nickname) AS largo</b> de players. Tipea:",r:"SELECT nickname, LENGTH(nickname) AS largo FROM players",h:"LENGTH + AS",n:2},
  {q:"Muestra <b>nickname, LENGTH(nickname) AS largo</b> de warriors. Tipea:",r:"SELECT nickname, LENGTH(nickname) AS largo FROM warriors",h:"LENGTH + AS",n:2},
  {q:"Muestra <b>UPPER(nickname) AS alias</b> de players. Tipea:",r:"SELECT UPPER(nickname) AS alias FROM players",h:"UPPER + AS",n:2},
  {q:"Muestra <b>LOWER(nickname) AS alias</b> de players. Tipea:",r:"SELECT LOWER(nickname) AS alias FROM players",h:"LOWER + AS",n:2},
  {q:"Muestra <b>SUBSTR(nickname, 1, 1) AS inicial</b> de players. Tipea:",r:"SELECT SUBSTR(nickname, 1, 1) AS inicial FROM players",h:"Inicial",n:2},
  {q:"Muestra <b>SUBSTR(nickname, 1, 3) AS corto</b> de assassins. Tipea:",r:"SELECT SUBSTR(nickname, 1, 3) AS corto FROM assassins",h:"SUBSTR + AS",n:2},
  {q:"Muestra <b>nickname || ' - ' || level</b> de players. Tipea:",r:"SELECT nickname || ' - ' || level FROM players",h:"|| une",n:2},
  {q:"Muestra <b>nickname || ' nivel ' || level AS ficha</b> de players. Tipea:",r:"SELECT nickname || ' nivel ' || level AS ficha FROM players",h:"|| + AS",n:2},
  {q:"Muestra <b>nickname || ' - ' || power AS ficha</b> de warriors. Tipea:",r:"SELECT nickname || ' - ' || power AS ficha FROM warriors",h:"|| une",n:2},
  {q:"Muestra <b>'Jugador: ' || nickname AS ficha</b> de players. Tipea:",r:"SELECT 'Jugador: ' || nickname AS ficha FROM players",h:"Texto + ||",n:2},
  {q:{sqlite:"Muestra <b>nickname || ' - ' || guild AS ficha</b> de players. Tipea:",
      postgres:"Muestra <b>CONCAT(nickname, ' - ', guild) AS ficha</b> de players, pa que un NULL no borre todo. Tipea:"},
   r:{sqlite:"SELECT nickname || ' - ' || guild AS ficha FROM players",
      postgres:"SELECT CONCAT(nickname, ' - ', guild) AS ficha FROM players"},
   h:{sqlite:"|| une", postgres:"CONCAT ignora NULL"},n:2},
  {q:"Muestra * de players donde <b>LOWER(nickname) LIKE 'n%'</b>. Tipea:",r:"SELECT * FROM players WHERE LOWER(nickname) LIKE 'n%'",h:"LOWER + LIKE",n:2},
  {q:"Muestra * de players donde <b>UPPER(nickname) LIKE 'N%'</b>. Tipea:",r:"SELECT * FROM players WHERE UPPER(nickname) LIKE 'N%'",h:"UPPER + LIKE",n:2},
  {q:"Muestra * de players donde <b>LENGTH(nickname) > 3</b>. Tipea:",r:"SELECT * FROM players WHERE LENGTH(nickname) > 3",h:"LENGTH + WHERE",n:2},
  {q:"Muestra * de players donde <b>LENGTH(nickname) = 3</b>. Tipea:",r:"SELECT * FROM players WHERE LENGTH(nickname) = 3",h:"LENGTH + WHERE",n:2},
  {q:"Muestra * de warriors donde <b>LENGTH(nickname) >= 5</b>. Tipea:",r:"SELECT * FROM warriors WHERE LENGTH(nickname) >= 5",h:"LENGTH + WHERE",n:2},
  {q:"Muestra * de players donde <b>SUBSTR(nickname, 1, 1) = 'N'</b>. Tipea:",r:"SELECT * FROM players WHERE SUBSTR(nickname, 1, 1) = 'N'",h:"SUBSTR + WHERE",n:2},
  {q:"Muestra <b>UPPER(nickname) || ' - ' || level AS ficha</b> de players. Tipea:",r:"SELECT UPPER(nickname) || ' - ' || level AS ficha FROM players",h:"UPPER + ||",n:3},
  {q:"Muestra <b>UPPER(nickname) AS alias, level</b> de players donde <b>level > 10</b>. Tipea:",r:"SELECT UPPER(nickname) AS alias, level FROM players WHERE level > 10",h:"UPPER + WHERE",n:3},
  {q:"Muestra <b>nickname, LENGTH(nickname) AS largo</b> de players ORDER BY <b>largo DESC</b>. Tipea:",r:"SELECT nickname, LENGTH(nickname) AS largo FROM players ORDER BY largo DESC",h:"LENGTH + ORDER",n:3},
  {q:"Muestra <b>UPPER(nickname) AS alias</b> de players ORDER BY <b>nickname ASC</b>. Tipea:",r:"SELECT UPPER(nickname) AS alias FROM players ORDER BY nickname ASC",h:"UPPER + ORDER",n:3},
  {q:"Muestra <b>nickname, LENGTH(nickname) AS largo</b> de players ORDER BY <b>largo DESC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT nickname, LENGTH(nickname) AS largo FROM players ORDER BY largo DESC LIMIT 5",h:"Top nombres largos",n:3},
  {q:"Muestra <b>SUBSTR(nickname, 1, 1) AS inicial, COUNT(*) AS total</b> de players GROUP BY <b>inicial</b>. Tipea:",r:"SELECT SUBSTR(nickname, 1, 1) AS inicial, COUNT(*) AS total FROM players GROUP BY inicial",h:"Inicial + GROUP",n:3},
  {q:"Muestra <b>LENGTH(nickname) AS largo, COUNT(*) AS total</b> de players GROUP BY <b>largo</b>. Tipea:",r:"SELECT LENGTH(nickname) AS largo, COUNT(*) AS total FROM players GROUP BY largo",h:"Largo + GROUP",n:3},
  {q:"Muestra <b>UPPER(SUBSTR(nickname, 1, 3)) AS corto</b> de players. Tipea:",r:"SELECT UPPER(SUBSTR(nickname, 1, 3)) AS corto FROM players",h:"UPPER + SUBSTR",n:3},
  {q:"Muestra <b>TRIM(UPPER(nickname)) AS alias</b> de players. Tipea:",r:"SELECT TRIM(UPPER(nickname)) AS alias FROM players",h:"TRIM + UPPER",n:3},
  {q:"Muestra <b>nickname || ' (' || level || ')' AS ficha</b> de players. Tipea:",r:"SELECT nickname || ' (' || level || ')' AS ficha FROM players",h:"|| doble",n:3},
  {q:"Muestra * de assassins donde <b>LOWER(nickname) LIKE '%a%'</b>. Tipea:",r:"SELECT * FROM assassins WHERE LOWER(nickname) LIKE '%a%'",h:"LOWER + LIKE",n:3},
  {q:"Muestra <b>nickname, UPPER(nickname) AS mayus, LOWER(nickname) AS minus</b> de players. Tipea:",r:"SELECT nickname, UPPER(nickname) AS mayus, LOWER(nickname) AS minus FROM players",h:"UPPER + LOWER",n:3},
  {q:"Muestra <b>REPLACE(nickname, 'a', '@') AS alias</b> de players. Tipea:",r:"SELECT REPLACE(nickname, 'a', '@') AS alias FROM players",h:"REPLACE",n:3},
  {q:{sqlite:"Muestra <b>nickname, INSTR(nickname, 'a') AS pos</b> de players. Tipea:",
      postgres:"Muestra <b>nickname, POSITION('a' IN nickname) AS pos</b> de players. Tipea:"},
   r:{sqlite:"SELECT nickname, INSTR(nickname, 'a') AS pos FROM players",
      postgres:"SELECT nickname, POSITION('a' IN nickname) AS pos FROM players"},
   h:{sqlite:"INSTR", postgres:"POSITION con IN"},n:3},
  {q:"BOSS: Muestra <b>UPPER(nickname) || ' - NIVEL ' || level AS ficha, LENGTH(nickname) AS largo</b> de players donde <b>level > 10</b> ORDER BY <b>largo DESC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT UPPER(nickname) || ' - NIVEL ' || level AS ficha, LENGTH(nickname) AS largo FROM players WHERE level > 10 ORDER BY largo DESC LIMIT 5",h:"BOSS texto",n:3}
],
case: [
  {q:"TEORÍA 1/10 - ¿Qué hace <b>CASE</b>?",r:"Elige un valor según una condición, como un SI... ENTONCES",o:["Elige un valor según una condición, como un SI... ENTONCES","Junta las filas que tienen el mismo valor en un grupo","Ordena las filas de mayor a menor","Cuenta cuántas filas cumplen una condición"],h:"CASE = SI... ENTONCES"},
  {q:"TEORÍA 2/10 - ¿Cómo es la estructura de CASE?",r:"Primero la condición con WHEN, luego el valor con THEN, el de respaldo con ELSE y se cierra con END",o:["Primero la condición con WHEN, luego el valor con THEN, el de respaldo con ELSE y se cierra con END","Primero el valor con THEN, luego la condición con WHEN y se cierra con ELSE","Nomás la condición y el valor, sin cerrar con nada","Primero ELSE, luego WHEN y al final THEN"],h:"WHEN - THEN - ELSE - END"},
  {q:"TEORÍA 3/10 - ¿CASE filtra filas?",r:"No, nomás etiqueta cada fila; pa filtrar se usa WHERE",o:["No, nomás etiqueta cada fila; pa filtrar se usa WHERE","Sí, quita las filas que no cumplen la condición","Sí, pero nomás si lleva ELSE","Nomás filtra si va junto a GROUP BY"],h:"CASE no filtra"},
  {q:"TEORÍA 4/10 - ¿Qué hace END en CASE?",r:"Cierra el CASE, sin END no jala",o:["Cierra el CASE, sin END no jala","Marca dónde empieza la condición","Es el valor que sale cuando no se cumple nada","Ordena el resultado al final"],h:"END cierra"},
  {q:{sqlite:"TEORÍA 5/10 - ¿Qué hace IIF con una condición y dos valores?",
      postgres:"TEORÍA 5/10 - ¿Existe IIF en Postgres?"},
   r:{sqlite:"Lo mismo que CASE con una condición, pero en corto: si se cumple da el primer valor y si no, el segundo",
      postgres:"No, IIF es de SQLite; en Postgres toca CASE completo"},
   o:{sqlite:["Lo mismo que CASE con una condición, pero en corto: si se cumple da el primer valor y si no, el segundo","Lo mismo que CASE pero con tres o más condiciones","Cuenta cuántas filas cumplen la condición","Filtra las filas que no cumplen la condición"],
      postgres:["No, IIF es de SQLite; en Postgres toca CASE completo","Sí, y se usa igual que en SQLite","Sí, pero nomás con números","Sí, pero se escribe IF con una sola I"]},
   h:{sqlite:"IIF = CASE corto", postgres:"Sin IIF, CASE completo"}},
  {q:"TEORÍA 6/10 - ¿Qué lleva un CASE bien hecho para etiquetar por nivel?",r:"La condición con WHEN, la etiqueta con THEN, la otra etiqueta con ELSE, el cierre con END y un nombre con AS",o:["La condición con WHEN, la etiqueta con THEN, la otra etiqueta con ELSE, el cierre con END y un nombre con AS","Nomás la condición y la etiqueta, sin ELSE ni END","La etiqueta primero y la condición después, sin cerrar","El nombre con AS primero y luego la condición"],h:"CASE completo"},
  {q:"TEORÍA 7/10 - ¿Cuál es el ERROR más común en CASE?",r:"Olvidar el END que lo cierra",o:["Olvidar el END que lo cierra","Poner las etiquetas entre comillas","Usar ELSE pa el valor de respaldo","Darle un nombre a la columna con AS"],h:"Falta END"},
  {q:"TEORÍA 8/10 - ¿Cómo haces un CASE con 3 opciones, tipo alto, medio y bajo?",r:"Con dos WHEN en orden de mayor a menor y el ELSE pa los que no entren en ninguno",o:["Con dos WHEN en orden de mayor a menor y el ELSE pa los que no entren en ninguno","Con tres ELSE, uno por cada opción","Con un solo WHEN y tres THEN seguidos","Poniendo primero el nivel más bajo, pa que agarre a todos"],h:"CASE con 3, de mayor a menor"},
  {q:{sqlite:"TEORÍA 9/10 - ¿Para qué juntas COUNT con CASE?",
      postgres:"TEORÍA 9/10 - ¿Qué hace COUNT(*) FILTER (WHERE level > 15)?"},
   r:{sqlite:"Pa contar nomás las filas que cumplen la condición, sin quitar las demás del resultado",
      postgres:"Cuenta nomás las filas que cumplen, es el atajo de COUNT con CASE"},
   o:{sqlite:["Pa contar nomás las filas que cumplen la condición, sin quitar las demás del resultado","Pa filtrar la tabla y dejar nomás los que cumplen","Pa ordenar el conteo de mayor a menor","Pa contar las letras de la etiqueta"],
      postgres:["Cuenta nomás las filas que cumplen, es el atajo de COUNT con CASE","Filtra la tabla y deja nomás los que cumplen","Ordena el conteo de mayor a menor","Cuenta las letras de la etiqueta"]},
   h:{sqlite:"COUNT + CASE", postgres:"FILTER es atajo"}},
  {q:"TEORÍA 10/10 - ¿Cuál es OTRO error en CASE?",r:"Poner la condición sin WHEN, directo después de CASE",o:["Poner la condición sin WHEN, directo después de CASE","Cerrar el CASE con END","Poner cada condición con su WHEN","Usar ELSE pa los que no cumplen ninguna"],h:"Falta WHEN"},
  {q:"Muestra <b>nickname, CASE WHEN level > 15 THEN 'PRO' ELSE 'NOVATO' END AS rango</b> de players. Tipea:",r:"SELECT nickname, CASE WHEN level > 15 THEN 'PRO' ELSE 'NOVATO' END AS rango FROM players",h:"CASE",n:1},
  {q:"Muestra <b>nickname, CASE WHEN level > 15 THEN 'PRO' ELSE 'NOVATO' END AS rango</b> de assassins. Tipea:",r:"SELECT nickname, CASE WHEN level > 15 THEN 'PRO' ELSE 'NOVATO' END AS rango FROM assassins",h:"CASE assassins",n:1},
  {q:"Muestra <b>nickname, CASE WHEN power > 80 THEN 'FUERTE' ELSE 'DEBIL' END AS fuerza</b> de warriors. Tipea:",r:"SELECT nickname, CASE WHEN power > 80 THEN 'FUERTE' ELSE 'DEBIL' END AS fuerza FROM warriors",h:"CASE power",n:1},
  {q:"Muestra <b>score, CASE WHEN score > 100 THEN 'WIN' ELSE 'LOSE' END AS resultado</b> de matches. Tipea:",r:"SELECT score, CASE WHEN score > 100 THEN 'WIN' ELSE 'LOSE' END AS resultado FROM matches",h:"CASE score",n:1},
  {q:"Muestra <b>nickname, CASE WHEN level >= 90 THEN 'DIOS' ELSE 'MORTAL' END AS tipo</b> de gods. Tipea:",r:"SELECT nickname, CASE WHEN level >= 90 THEN 'DIOS' ELSE 'MORTAL' END AS tipo FROM gods",h:"CASE gods",n:1},
  {q:"Muestra <b>nickname, CASE WHEN guild_id = 1 THEN 'DRAGON' ELSE 'OTRO' END AS gremio</b> de players. Tipea:",r:"SELECT nickname, CASE WHEN guild_id = 1 THEN 'DRAGON' ELSE 'OTRO' END AS gremio FROM players",h:"CASE guild_id",n:1},
  {q:"Muestra <b>nickname, CASE WHEN mentor_id IS NULL THEN 'SIN MENTOR' ELSE 'CON MENTOR' END AS estado</b> de assassins. Tipea:",r:"SELECT nickname, CASE WHEN mentor_id IS NULL THEN 'SIN MENTOR' ELSE 'CON MENTOR' END AS estado FROM assassins",h:"CASE IS NULL",n:1},
  {q:"Muestra <b>nickname, CASE WHEN guild_id IS NULL THEN 'SIN GREMIO' ELSE 'CON GREMIO' END AS estado</b> de players. Tipea:",r:"SELECT nickname, CASE WHEN guild_id IS NULL THEN 'SIN GREMIO' ELSE 'CON GREMIO' END AS estado FROM players",h:"CASE IS NULL",n:1},
  {q:"Muestra <b>nickname, CASE WHEN level > 15 THEN 'PRO' END AS rango</b> de players, sin ELSE. Tipea:",r:"SELECT nickname, CASE WHEN level > 15 THEN 'PRO' END AS rango FROM players",h:"CASE sin ELSE",n:1},
  {q:"Muestra <b>*</b> de players donde <b>level > 15</b>. Tipea:",r:"SELECT * FROM players WHERE level > 15",h:"WHERE filtra",n:1},
  {q:"Muestra <b>nickname, CASE WHEN level >= 20 THEN 'MAX' WHEN level >= 10 THEN 'MEDIO' ELSE 'BAJO' END AS nivel_txt</b> de players. Tipea:",r:"SELECT nickname, CASE WHEN level >= 20 THEN 'MAX' WHEN level >= 10 THEN 'MEDIO' ELSE 'BAJO' END AS nivel_txt FROM players",h:"CASE con 3",n:2},
  {q:"Muestra <b>nickname, CASE WHEN level >= 20 THEN 'MAX' WHEN level >= 10 THEN 'MEDIO' ELSE 'BAJO' END AS nivel_txt</b> de champions. Tipea:",r:"SELECT nickname, CASE WHEN level >= 20 THEN 'MAX' WHEN level >= 10 THEN 'MEDIO' ELSE 'BAJO' END AS nivel_txt FROM champions",h:"CASE champions",n:2},
  {q:"Muestra <b>nickname, CASE WHEN power >= 100 THEN 'BOSS' WHEN power >= 50 THEN 'FUERTE' ELSE 'DEBIL' END AS tipo</b> de warriors. Tipea:",r:"SELECT nickname, CASE WHEN power >= 100 THEN 'BOSS' WHEN power >= 50 THEN 'FUERTE' ELSE 'DEBIL' END AS tipo FROM warriors",h:"CASE con 3",n:2},
  {q:"Muestra <b>player_id, CASE WHEN score >= 200 THEN 'EPICO' WHEN score >= 100 THEN 'WIN' ELSE 'LOSE' END AS resultado</b> de matches. Tipea:",r:"SELECT player_id, CASE WHEN score >= 200 THEN 'EPICO' WHEN score >= 100 THEN 'WIN' ELSE 'LOSE' END AS resultado FROM matches",h:"CASE con 3",n:2},
  {q:"Muestra <b>nickname, CASE WHEN guild_id = 1 THEN 'UNO' WHEN guild_id = 2 THEN 'DOS' ELSE 'OTRO' END AS gremio</b> de warriors. Tipea:",r:"SELECT nickname, CASE WHEN guild_id = 1 THEN 'UNO' WHEN guild_id = 2 THEN 'DOS' ELSE 'OTRO' END AS gremio FROM warriors",h:"CASE con 3",n:2},
  {q:{sqlite:"Muestra <b>nickname, IIF(level > 15, 'PRO', 'NOVATO') AS rango</b> de players. Tipea:",
      postgres:"Muestra <b>nickname, CASE WHEN level > 15 THEN 'PRO' ELSE 'NOVATO' END AS rango</b> de players, sin IIF. Tipea:"},
   r:{sqlite:"SELECT nickname, IIF(level > 15, 'PRO', 'NOVATO') AS rango FROM players",
      postgres:"SELECT nickname, CASE WHEN level > 15 THEN 'PRO' ELSE 'NOVATO' END AS rango FROM players"},
   h:{sqlite:"IIF corto", postgres:"CASE completo"},n:2},
  {q:{sqlite:"Muestra <b>nickname, IIF(power > 80, 'FUERTE', 'DEBIL') AS fuerza</b> de warriors. Tipea:",
      postgres:"Muestra <b>nickname, CASE WHEN power > 80 THEN 'FUERTE' ELSE 'DEBIL' END AS fuerza</b> de warriors, sin IIF. Tipea:"},
   r:{sqlite:"SELECT nickname, IIF(power > 80, 'FUERTE', 'DEBIL') AS fuerza FROM warriors",
      postgres:"SELECT nickname, CASE WHEN power > 80 THEN 'FUERTE' ELSE 'DEBIL' END AS fuerza FROM warriors"},
   h:{sqlite:"IIF power", postgres:"CASE completo"},n:2},
  {q:{sqlite:"Muestra <b>COUNT(CASE WHEN level > 15 THEN 1 END) AS pros</b> de players. Tipea:",
      postgres:"Muestra <b>COUNT(*) FILTER (WHERE level > 15) AS pros</b> de players. Tipea:"},
   r:{sqlite:"SELECT COUNT(CASE WHEN level > 15 THEN 1 END) AS pros FROM players",
      postgres:"SELECT COUNT(*) FILTER (WHERE level > 15) AS pros FROM players"},
   h:{sqlite:"COUNT + CASE", postgres:"COUNT + FILTER"},n:2},
  {q:"Muestra <b>SUM(CASE WHEN guild_id = 1 THEN 1 ELSE 0 END) AS total_guild1</b> de players. Tipea:",r:"SELECT SUM(CASE WHEN guild_id = 1 THEN 1 ELSE 0 END) AS total_guild1 FROM players",h:"SUM + CASE",n:2},
  {q:{sqlite:"Muestra <b>COUNT(CASE WHEN score > 100 THEN 1 END) AS wins</b> de matches. Tipea:",
      postgres:"Muestra <b>COUNT(*) FILTER (WHERE score > 100) AS wins</b> de matches. Tipea:"},
   r:{sqlite:"SELECT COUNT(CASE WHEN score > 100 THEN 1 END) AS wins FROM matches",
      postgres:"SELECT COUNT(*) FILTER (WHERE score > 100) AS wins FROM matches"},
   h:{sqlite:"COUNT + CASE", postgres:"COUNT + FILTER"},n:2},
  {q:"Muestra <b>SUM(CASE WHEN level >= 20 THEN 1 ELSE 0 END) AS maximos</b> de champions. Tipea:",r:"SELECT SUM(CASE WHEN level >= 20 THEN 1 ELSE 0 END) AS maximos FROM champions",h:"SUM + CASE",n:2},
  {q:{sqlite:"Muestra <b>COUNT(CASE WHEN guild_id IS NULL THEN 1 END) AS sin_gremio</b> de players. Tipea:",
      postgres:"Muestra <b>COUNT(*) FILTER (WHERE guild_id IS NULL) AS sin_gremio</b> de players. Tipea:"},
   r:{sqlite:"SELECT COUNT(CASE WHEN guild_id IS NULL THEN 1 END) AS sin_gremio FROM players",
      postgres:"SELECT COUNT(*) FILTER (WHERE guild_id IS NULL) AS sin_gremio FROM players"},
   h:{sqlite:"COUNT sin gremio", postgres:"FILTER sin gremio"},n:2},
  {q:"Muestra <b>nickname, level, CASE WHEN level > 15 THEN 'PRO' ELSE 'NOVATO' END AS rango</b> de players ORDER BY <b>level DESC</b>. Tipea:",r:"SELECT nickname, level, CASE WHEN level > 15 THEN 'PRO' ELSE 'NOVATO' END AS rango FROM players ORDER BY level DESC",h:"CASE + ORDER",n:2},
  {q:"Muestra <b>nickname, CASE WHEN level > 10 THEN level * 2 ELSE level END AS puntos</b> de players. Tipea:",r:"SELECT nickname, CASE WHEN level > 10 THEN level * 2 ELSE level END AS puntos FROM players",h:"CASE con cálculo",n:2},
  {q:"Muestra <b>nickname, CASE WHEN LENGTH(nickname) > 5 THEN 'LARGO' ELSE 'CORTO' END AS largo</b> de players. Tipea:",r:"SELECT nickname, CASE WHEN LENGTH(nickname) > 5 THEN 'LARGO' ELSE 'CORTO' END AS largo FROM players",h:"CASE + LENGTH",n:2},
  {q:"Muestra <b>nickname, CASE WHEN level BETWEEN 10 AND 20 THEN 'MEDIO' ELSE 'OTRO' END AS rango</b> de players. Tipea:",r:"SELECT nickname, CASE WHEN level BETWEEN 10 AND 20 THEN 'MEDIO' ELSE 'OTRO' END AS rango FROM players",h:"CASE BETWEEN",n:2},
  {q:"Muestra <b>nickname, CASE WHEN nickname LIKE 'N%' THEN 'N' ELSE 'OTRA' END AS inicial</b> de players. Tipea:",r:"SELECT nickname, CASE WHEN nickname LIKE 'N%' THEN 'N' ELSE 'OTRA' END AS inicial FROM players",h:"CASE LIKE",n:2},
  {q:"Muestra <b>nickname, CASE WHEN mentor_id IS NOT NULL THEN 'CON MENTOR' ELSE 'SOLO' END AS estado</b> de assassins. Tipea:",r:"SELECT nickname, CASE WHEN mentor_id IS NOT NULL THEN 'CON MENTOR' ELSE 'SOLO' END AS estado FROM assassins",h:"CASE IS NOT NULL",n:2},
  {q:"Muestra <b>guild_id, CASE WHEN COUNT(*) > 1 THEN 'GRANDE' ELSE 'CHICO' END AS tamano</b> de warriors GROUP BY <b>guild_id</b>. Tipea:",r:"SELECT guild_id, CASE WHEN COUNT(*) > 1 THEN 'GRANDE' ELSE 'CHICO' END AS tamano FROM warriors GROUP BY guild_id",h:"CASE + GROUP BY",n:3},
  {q:{sqlite:"Muestra <b>guild_id, COUNT(CASE WHEN level > 15 THEN 1 END) AS pros</b> de assassins GROUP BY <b>guild_id</b>. Tipea:",
      postgres:"Muestra <b>guild_id, COUNT(*) FILTER (WHERE level > 15) AS pros</b> de assassins GROUP BY <b>guild_id</b>. Tipea:"},
   r:{sqlite:"SELECT guild_id, COUNT(CASE WHEN level > 15 THEN 1 END) AS pros FROM assassins GROUP BY guild_id",
      postgres:"SELECT guild_id, COUNT(*) FILTER (WHERE level > 15) AS pros FROM assassins GROUP BY guild_id"},
   h:{sqlite:"GROUP + CASE", postgres:"GROUP + FILTER"},n:3},
  {q:"Muestra <b>guild_id, SUM(CASE WHEN power > 80 THEN 1 ELSE 0 END) AS fuertes</b> de warriors GROUP BY <b>guild_id</b>. Tipea:",r:"SELECT guild_id, SUM(CASE WHEN power > 80 THEN 1 ELSE 0 END) AS fuertes FROM warriors GROUP BY guild_id",h:"GROUP + CASE",n:3},
  {q:{sqlite:"Muestra <b>guild_id, AVG(CASE WHEN power > 50 THEN power END) AS prom_fuertes</b> de warriors GROUP BY <b>guild_id</b>. Tipea:",
      postgres:"Muestra <b>guild_id, AVG(power) FILTER (WHERE power > 50) AS prom_fuertes</b> de warriors GROUP BY <b>guild_id</b>. Tipea:"},
   r:{sqlite:"SELECT guild_id, AVG(CASE WHEN power > 50 THEN power END) AS prom_fuertes FROM warriors GROUP BY guild_id",
      postgres:"SELECT guild_id, AVG(power) FILTER (WHERE power > 50) AS prom_fuertes FROM warriors GROUP BY guild_id"},
   h:{sqlite:"AVG + CASE", postgres:"AVG + FILTER"},n:3},
  {q:"Muestra <b>nickname, CASE WHEN mentor_id IS NULL THEN 'SIN MENTOR' ELSE 'CON MENTOR' END AS estado, level</b> de assassins ORDER BY <b>level DESC</b>. Tipea:",r:"SELECT nickname, CASE WHEN mentor_id IS NULL THEN 'SIN MENTOR' ELSE 'CON MENTOR' END AS estado, level FROM assassins ORDER BY level DESC",h:"CASE IS NULL + ORDER",n:3},
  {q:{sqlite:"Muestra <b>nickname, CASE WHEN julianday('now') - julianday(created_at) > 30 THEN 'VIEJO' ELSE 'NUEVO' END AS antiguedad</b> de players. Tipea:",
      postgres:"Muestra <b>nickname, CASE WHEN CURRENT_DATE - created_at > 30 THEN 'VIEJO' ELSE 'NUEVO' END AS antiguedad</b> de players. Tipea:"},
   r:{sqlite:"SELECT nickname, CASE WHEN julianday('now') - julianday(created_at) > 30 THEN 'VIEJO' ELSE 'NUEVO' END AS antiguedad FROM players",
      postgres:"SELECT nickname, CASE WHEN CURRENT_DATE - created_at > 30 THEN 'VIEJO' ELSE 'NUEVO' END AS antiguedad FROM players"},
   h:{sqlite:"CASE + JULIANDAY", postgres:"CASE + resta fechas"},n:3},
  {q:{sqlite:"Muestra <b>player_id, CASE WHEN julianday('now') - julianday(fecha) > 30 THEN 'INACTIVO' ELSE 'ACTIVO' END AS estado</b> de matches. Tipea:",
      postgres:"Muestra <b>player_id, CASE WHEN CURRENT_DATE - fecha > 30 THEN 'INACTIVO' ELSE 'ACTIVO' END AS estado</b> de matches. Tipea:"},
   r:{sqlite:"SELECT player_id, CASE WHEN julianday('now') - julianday(fecha) > 30 THEN 'INACTIVO' ELSE 'ACTIVO' END AS estado FROM matches",
      postgres:"SELECT player_id, CASE WHEN CURRENT_DATE - fecha > 30 THEN 'INACTIVO' ELSE 'ACTIVO' END AS estado FROM matches"},
   h:{sqlite:"CASE + JULIANDAY", postgres:"CASE + resta fechas"},n:3},
  {q:"Muestra <b>nickname, level, CASE WHEN level > 15 THEN 'PRO' ELSE 'NOVATO' END AS rango</b> de assassins ORDER BY <b>level DESC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT nickname, level, CASE WHEN level > 15 THEN 'PRO' ELSE 'NOVATO' END AS rango FROM assassins ORDER BY level DESC LIMIT 5",h:"CASE + LIMIT",n:3},
  {q:{sqlite:"Muestra <b>COUNT(*) AS total, SUM(CASE WHEN level > 15 THEN 1 ELSE 0 END) AS pros</b> de players. Tipea:",
      postgres:"Muestra <b>COUNT(*) AS total, COUNT(*) FILTER (WHERE level > 15) AS pros</b> de players. Tipea:"},
   r:{sqlite:"SELECT COUNT(*) AS total, SUM(CASE WHEN level > 15 THEN 1 ELSE 0 END) AS pros FROM players",
      postgres:"SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE level > 15) AS pros FROM players"},
   h:{sqlite:"COUNT + SUM CASE", postgres:"COUNT + FILTER"},n:3},
  {q:"Muestra <b>nickname, level</b> de players ORDER BY <b>CASE WHEN level >= 20 THEN 0 WHEN level >= 10 THEN 1 ELSE 2 END, level DESC</b>. Tipea:",r:"SELECT nickname, level FROM players ORDER BY CASE WHEN level >= 20 THEN 0 WHEN level >= 10 THEN 1 ELSE 2 END, level DESC",h:"CASE en ORDER BY",n:3},
  {q:"Muestra <b>nickname, guild_id</b> de players ORDER BY <b>CASE WHEN guild_id IS NULL THEN 1 ELSE 0 END, nickname ASC</b>. Tipea:",r:"SELECT nickname, guild_id FROM players ORDER BY CASE WHEN guild_id IS NULL THEN 1 ELSE 0 END, nickname ASC",h:"Sin gremio al final",n:3},
  {q:"BOSS: Muestra <b>nickname, level, CASE WHEN level >= 20 THEN 'MAX' WHEN level >= 10 THEN 'MEDIO' ELSE 'BAJO' END AS rango</b> de players ORDER BY <b>level DESC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT nickname, level, CASE WHEN level >= 20 THEN 'MAX' WHEN level >= 10 THEN 'MEDIO' ELSE 'BAJO' END AS rango FROM players ORDER BY level DESC LIMIT 5",h:"BOSS CASE",n:3}
],
  cast: [
  {q:"TEORÍA 1/10 - Tablas: players(id, nickname, level, guild_id, created_at), warriors(id, nickname, level, power, guild_id), assassins(id, nickname, level, mentor_id, guild_id), champions(id, nickname, level), guilds(id, name), matches(id, player_id, score, fecha). ¿Qué es NULL?",r:"Dato vacío, no es cero ni texto vacío",h:"NULL = vacío"},
  {q:"TEORÍA 2/10 - ¿Qué hace COALESCE(guild_id, 0)?",r:"Si guild_id es NULL, pon 0",h:"COALESCE si es NULL"},
  {q:"TEORÍA 3/10 - ¿Qué hace NULLIF(level, 0)?",r:"Si level es 0 regresa NULL, si no regresa level",h:"NULLIF inverso de COALESCE"},
  {q:{sqlite:"TEORÍA 4/10 - ¿Qué hace CAST(level AS TEXT)?",
      postgres:"TEORÍA 4/10 - ¿Qué hace level::text?"},
   r:{sqlite:"Convierte el número a texto",
      postgres:"Convierte el número a texto, :: es el atajo de CAST"},
   h:{sqlite:"CAST a TEXT", postgres:":: es CAST corto"}},
  {q:"TEORÍA 5/10 - ¿Qué hace CAST(score AS INTEGER)?",r:"Convierte a número entero",h:"CAST a INTEGER"},
  {q:{sqlite:"TEORÍA 6/10 - ¿Qué hace CAST(score AS REAL)?",
      postgres:"TEORÍA 6/10 - ¿Qué hace score::numeric?"},
   r:{sqlite:"Convierte a número con decimales",
      postgres:"Convierte a número con decimales, y ese sí lo acepta ROUND"},
   h:{sqlite:"CAST a REAL", postgres:"::numeric pa ROUND"}},
  {q:{sqlite:"TEORÍA 7/10 - ¿Cuál está CORRECTA?",
      postgres:"TEORÍA 7/10 - ¿Cuál está CORRECTA en Postgres?"},
   r:{sqlite:"SELECT CAST(level AS TEXT) FROM players;",
      postgres:"SELECT level::text FROM players;"},
   h:{sqlite:"CAST con AS", postgres:"::text"}},
  {q:"TEORÍA 8/10 - ¿Cuál está INCORRECTA?",r:"SELECT CAST(level TEXT) FROM players;",h:"Falta AS"},
  {q:{sqlite:"TEORÍA 9/10 - ¿Cuál está CORRECTA con COALESCE?",
      postgres:"TEORÍA 9/10 - ¿COALESCE(fecha, 'SIN FECHA') jala en Postgres?"},
   r:{sqlite:"SELECT COALESCE(guild_id, 0) AS gremio FROM players;",
      postgres:"No, fecha es fecha y 'SIN FECHA' es texto, hay que poner fecha::text"},
   h:{sqlite:"COALESCE + AS", postgres:"Mismo tipo o truena"}},
  {q:"TEORÍA 10/10 - ¿Cuál está INCORRECTA para buscar NULL?",r:"SELECT * FROM players WHERE guild_id = NULL;",h:"NULL se busca con IS NULL"},
  {q:{sqlite:"Muestra <b>CAST(level AS TEXT) AS nivel_txt</b> de players. Tipea:",
      postgres:"Muestra <b>level::text AS nivel_txt</b> de players. Tipea:"},
   r:{sqlite:"SELECT CAST(level AS TEXT) AS nivel_txt FROM players",
      postgres:"SELECT level::text AS nivel_txt FROM players"},
   h:{sqlite:"CAST TEXT", postgres:"::text"},n:1},
  {q:"Muestra <b>CAST(level AS TEXT) AS nivel_txt</b> de assassins. Tipea:",r:"SELECT CAST(level AS TEXT) AS nivel_txt FROM assassins",h:"CAST TEXT",n:1},
  {q:{sqlite:"Muestra <b>CAST(score AS REAL) AS score_real</b> de matches. Tipea:",
      postgres:"Muestra <b>score::numeric AS score_real</b> de matches. Tipea:"},
   r:{sqlite:"SELECT CAST(score AS REAL) AS score_real FROM matches",
      postgres:"SELECT score::numeric AS score_real FROM matches"},
   h:{sqlite:"CAST REAL", postgres:"::numeric"},n:1},
  {q:"Muestra <b>CAST(power AS REAL) AS power_real</b> de warriors. Tipea:",r:"SELECT CAST(power AS REAL) AS power_real FROM warriors",h:"CAST REAL",n:1},
  {q:"Muestra <b>COALESCE(guild_id, 0) AS gremio</b> de players. Tipea:",r:"SELECT COALESCE(guild_id, 0) AS gremio FROM players",h:"COALESCE",n:1},
  {q:"Muestra <b>COALESCE(guild_id, 0) AS gremio</b> de assassins. Tipea:",r:"SELECT COALESCE(guild_id, 0) AS gremio FROM assassins",h:"COALESCE",n:1},
  {q:"Muestra <b>COALESCE(mentor_id, 0) AS mentor</b> de assassins. Tipea:",r:"SELECT COALESCE(mentor_id, 0) AS mentor FROM assassins",h:"COALESCE mentor",n:1},
  {q:"Muestra <b>COALESCE(nickname, 'SIN NOMBRE') AS nombre</b> de players. Tipea:",r:"SELECT COALESCE(nickname, 'SIN NOMBRE') AS nombre FROM players",h:"COALESCE texto",n:1},
  {q:"Muestra <b>COALESCE(level, 1) AS nivel</b> de players. Tipea:",r:"SELECT COALESCE(level, 1) AS nivel FROM players",h:"COALESCE level",n:1},
  {q:"Muestra <b>COALESCE(score, 0) AS puntos</b> de matches. Tipea:",r:"SELECT COALESCE(score, 0) AS puntos FROM matches",h:"COALESCE score",n:1},
  {q:"Muestra <b>COALESCE(power, 0) AS fuerza</b> de warriors. Tipea:",r:"SELECT COALESCE(power, 0) AS fuerza FROM warriors",h:"COALESCE power",n:1},
  {q:"Muestra <b>NULLIF(level, 0) AS nivel</b> de players. Tipea:",r:"SELECT NULLIF(level, 0) AS nivel FROM players",h:"NULLIF",n:1},
  {q:"Muestra * de players donde <b>guild_id IS NULL</b>. Tipea:",r:"SELECT * FROM players WHERE guild_id IS NULL",h:"IS NULL",n:1},
  {q:"Muestra * de players donde <b>guild_id IS NOT NULL</b>. Tipea:",r:"SELECT * FROM players WHERE guild_id IS NOT NULL",h:"IS NOT NULL",n:1},
  {q:"Muestra * de assassins donde <b>mentor_id IS NULL</b>. Tipea:",r:"SELECT * FROM assassins WHERE mentor_id IS NULL",h:"IS NULL mentor",n:1},
  {q:{sqlite:"Muestra <b>nickname || ' Nv.' || CAST(level AS TEXT) AS ficha</b> de players. Tipea:",
      postgres:"Muestra <b>nickname || ' Nv.' || level::text AS ficha</b> de players. Tipea:"},
   r:{sqlite:"SELECT nickname || ' Nv.' || CAST(level AS TEXT) AS ficha FROM players",
      postgres:"SELECT nickname || ' Nv.' || level::text AS ficha FROM players"},
   h:{sqlite:"CAST + ||", postgres:"::text + ||"},n:2},
  {q:"Muestra <b>nickname || ' - ' || CAST(guild_id AS TEXT) AS ficha</b> de assassins. Tipea:",r:"SELECT nickname || ' - ' || CAST(guild_id AS TEXT) AS ficha FROM assassins",h:"CAST + ||",n:2},
  {q:"Muestra <b>nickname, COALESCE(guild_id, 0) AS gremio</b> de players ORDER BY <b>gremio ASC</b>. Tipea:",r:"SELECT nickname, COALESCE(guild_id, 0) AS gremio FROM players ORDER BY gremio ASC",h:"COALESCE + ORDER",n:2},
  {q:{sqlite:"Muestra <b>CAST(guild_id AS TEXT) AS gremio_txt</b> de players. Tipea:",
      postgres:"Muestra <b>guild_id::text AS gremio_txt</b> de players. Tipea:"},
   r:{sqlite:"SELECT CAST(guild_id AS TEXT) AS gremio_txt FROM players",
      postgres:"SELECT guild_id::text AS gremio_txt FROM players"},
   h:{sqlite:"CAST guild_id", postgres:"::text"},n:2},
  {q:"Muestra <b>CAST(score AS TEXT) || ' pts' AS puntos</b> de matches. Tipea:",r:"SELECT CAST(score AS TEXT) || ' pts' AS puntos FROM matches",h:"CAST + ||",n:2},
  {q:"Muestra <b>name || ' #' || CAST(id AS TEXT) AS ficha</b> de guilds. Tipea:",r:"SELECT name || ' #' || CAST(id AS TEXT) AS ficha FROM guilds",h:"CAST guilds",n:2},
  {q:{sqlite:"Muestra <b>player_id, COALESCE(fecha, 'SIN FECHA') AS fecha_txt</b> de matches. Tipea:",
      postgres:"Muestra <b>player_id, COALESCE(fecha::text, 'SIN FECHA') AS fecha_txt</b> de matches. Tipea:"},
   r:{sqlite:"SELECT player_id, COALESCE(fecha, 'SIN FECHA') AS fecha_txt FROM matches",
      postgres:"SELECT player_id, COALESCE(fecha::text, 'SIN FECHA') AS fecha_txt FROM matches"},
   h:{sqlite:"COALESCE fecha", postgres:"fecha::text primero"},n:2},
  {q:{sqlite:"Muestra <b>nickname, COALESCE(created_at, 'SIN FECHA') AS registro</b> de players. Tipea:",
      postgres:"Muestra <b>nickname, COALESCE(created_at::text, 'SIN FECHA') AS registro</b> de players. Tipea:"},
   r:{sqlite:"SELECT nickname, COALESCE(created_at, 'SIN FECHA') AS registro FROM players",
      postgres:"SELECT nickname, COALESCE(created_at::text, 'SIN FECHA') AS registro FROM players"},
   h:{sqlite:"COALESCE fecha", postgres:"created_at::text primero"},n:2},
  {q:{sqlite:"Muestra <b>CAST(level AS REAL) / 10 AS nivel_real</b> de champions. Tipea:",
      postgres:"Muestra <b>level::numeric / 10 AS nivel_real</b> de champions. Tipea:"},
   r:{sqlite:"SELECT CAST(level AS REAL) / 10 AS nivel_real FROM champions",
      postgres:"SELECT level::numeric / 10 AS nivel_real FROM champions"},
   h:{sqlite:"CAST REAL divide", postgres:"::numeric divide"},n:2},
  {q:"Muestra * de players donde <b>COALESCE(level, 0) > 10</b>. Tipea:",r:"SELECT * FROM players WHERE COALESCE(level, 0) > 10",h:"COALESCE + WHERE",n:2},
  {q:"Muestra * de assassins donde <b>COALESCE(mentor_id, 0) = 0</b>. Tipea:",r:"SELECT * FROM assassins WHERE COALESCE(mentor_id, 0) = 0",h:"COALESCE + WHERE",n:2},
  {q:"Muestra <b>nickname, CAST(level AS REAL) / NULLIF(level, 0) AS division</b> de players. Tipea:",r:"SELECT nickname, CAST(level AS REAL) / NULLIF(level, 0) AS division FROM players",h:"NULLIF división segura",n:2},
  {q:{sqlite:"Muestra <b>nickname, CAST(julianday('now') - julianday(created_at) AS INTEGER) AS dias</b> de players. Tipea:",
      postgres:"Muestra <b>nickname, CURRENT_DATE - created_at AS dias</b> de players. Tipea:"},
   r:{sqlite:"SELECT nickname, CAST(julianday('now') - julianday(created_at) AS INTEGER) AS dias FROM players",
      postgres:"SELECT nickname, CURRENT_DATE - created_at AS dias FROM players"},
   h:{sqlite:"CAST + JULIANDAY", postgres:"Resta fechas"},n:3},
  {q:{sqlite:"Muestra <b>player_id, CAST(julianday('now') - julianday(fecha) AS INTEGER) AS dias</b> de matches. Tipea:",
      postgres:"Muestra <b>player_id, CURRENT_DATE - fecha AS dias</b> de matches. Tipea:"},
   r:{sqlite:"SELECT player_id, CAST(julianday('now') - julianday(fecha) AS INTEGER) AS dias FROM matches",
      postgres:"SELECT player_id, CURRENT_DATE - fecha AS dias FROM matches"},
   h:{sqlite:"CAST + JULIANDAY", postgres:"Resta fechas"},n:3},
  {q:{sqlite:"Muestra <b>nickname, CAST(julianday('now') - julianday(created_at) AS INTEGER) AS dias</b> de players ORDER BY <b>dias DESC</b>. Tipea:",
      postgres:"Muestra <b>nickname, CURRENT_DATE - created_at AS dias</b> de players ORDER BY <b>dias DESC</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, CAST(julianday('now') - julianday(created_at) AS INTEGER) AS dias FROM players ORDER BY dias DESC",
      postgres:"SELECT nickname, CURRENT_DATE - created_at AS dias FROM players ORDER BY dias DESC"},
   h:{sqlite:"JULIANDAY + ORDER", postgres:"Resta + ORDER"},n:3},
  {q:"Muestra <b>AVG(CAST(level AS REAL)) AS prom</b> de players. Tipea:",r:"SELECT AVG(CAST(level AS REAL)) AS prom FROM players",h:"AVG + CAST",n:3},
  {q:{sqlite:"Muestra <b>ROUND(AVG(CAST(score AS REAL)), 2) AS prom</b> de matches. Tipea:",
      postgres:"Muestra <b>ROUND(AVG(score::numeric), 2) AS prom</b> de matches. Tipea:"},
   r:{sqlite:"SELECT ROUND(AVG(CAST(score AS REAL)), 2) AS prom FROM matches",
      postgres:"SELECT ROUND(AVG(score::numeric), 2) AS prom FROM matches"},
   h:{sqlite:"ROUND + CAST", postgres:"::numeric pa ROUND"},n:3},
  {q:"Muestra <b>guild_id, AVG(COALESCE(level, 0)) AS prom</b> de players GROUP BY <b>guild_id</b>. Tipea:",r:"SELECT guild_id, AVG(COALESCE(level, 0)) AS prom FROM players GROUP BY guild_id",h:"GROUP + COALESCE",n:3},
  {q:"Muestra <b>guild_id, SUM(COALESCE(power, 0)) AS total</b> de warriors GROUP BY <b>guild_id</b>. Tipea:",r:"SELECT guild_id, SUM(COALESCE(power, 0)) AS total FROM warriors GROUP BY guild_id",h:"GROUP + COALESCE",n:3},
  {q:"Muestra <b>COALESCE(TRIM(nickname), 'SIN NOMBRE') AS limpio</b> de players. Tipea:",r:"SELECT COALESCE(TRIM(nickname), 'SIN NOMBRE') AS limpio FROM players",h:"COALESCE + TRIM",n:3},
  {q:"Muestra <b>UPPER(COALESCE(nickname, 'sin nombre')) AS nombre</b> de assassins. Tipea:",r:"SELECT UPPER(COALESCE(nickname, 'sin nombre')) AS nombre FROM assassins",h:"UPPER + COALESCE",n:3},
  {q:"Muestra <b>nickname, CASE WHEN COALESCE(level, 0) > 15 THEN 'PRO' ELSE 'NOVATO' END AS rango</b> de players. Tipea:",r:"SELECT nickname, CASE WHEN COALESCE(level, 0) > 15 THEN 'PRO' ELSE 'NOVATO' END AS rango FROM players",h:"CASE + COALESCE",n:3},
  {q:"Muestra <b>COUNT(*) AS total, COUNT(guild_id) AS con_gremio</b> de players. Tipea:",r:"SELECT COUNT(*) AS total, COUNT(guild_id) AS con_gremio FROM players",h:"COUNT ignora NULL",n:3},
  {q:{sqlite:"Muestra <b>nickname || ' Nv.' || CAST(COALESCE(level, 1) AS TEXT) AS ficha</b> de players. Tipea:",
      postgres:"Muestra <b>nickname || ' Nv.' || COALESCE(level, 1)::text AS ficha</b> de players. Tipea:"},
   r:{sqlite:"SELECT nickname || ' Nv.' || CAST(COALESCE(level, 1) AS TEXT) AS ficha FROM players",
      postgres:"SELECT nickname || ' Nv.' || COALESCE(level, 1)::text AS ficha FROM players"},
   h:{sqlite:"CAST + COALESCE", postgres:"COALESCE + ::text"},n:3},
  {q:"Muestra <b>COALESCE(NULLIF(TRIM(nickname), ''), 'SIN NOMBRE') AS nombre</b> de players. Tipea:",r:"SELECT COALESCE(NULLIF(TRIM(nickname), ''), 'SIN NOMBRE') AS nombre FROM players",h:"NULLIF + COALESCE",n:3},
  {q:{sqlite:"BOSS: Muestra <b>COALESCE(TRIM(nickname), 'SIN NOMBRE') AS nombre, CAST(julianday('now') - julianday(created_at) AS INTEGER) AS dias</b> de players ORDER BY <b>dias DESC</b> LIMIT <b>5</b>. Tipea:",
      postgres:"BOSS: Muestra <b>COALESCE(TRIM(nickname), 'SIN NOMBRE') AS nombre, CURRENT_DATE - created_at AS dias</b> de players ORDER BY <b>dias DESC</b> LIMIT <b>5</b>. Tipea:"},
   r:{sqlite:"SELECT COALESCE(TRIM(nickname), 'SIN NOMBRE') AS nombre, CAST(julianday('now') - julianday(created_at) AS INTEGER) AS dias FROM players ORDER BY dias DESC LIMIT 5",
      postgres:"SELECT COALESCE(TRIM(nickname), 'SIN NOMBRE') AS nombre, CURRENT_DATE - created_at AS dias FROM players ORDER BY dias DESC LIMIT 5"},
   h:"BOSS CAST",n:3}
],
joins: [
  {q:"TEORÍA 1/10 - Tablas: players(id, nickname, level, guild_id, referido_id, created_at), matches(id, player_id, score, fecha), guilds(id, name), warriors(id, nickname, level, power, guild_id). ¿Qué hace JOIN?",r:"Junta 2 tablas en una sola",h:"JOIN = junta"},
  {q:"TEORÍA 2/10 - ¿Qué hace JOIN a secas, sin INNER?",r:"Lo mismo que INNER JOIN, solo los que tienen pareja",h:"JOIN = INNER JOIN"},
  {q:"TEORÍA 3/10 - ¿Qué hace LEFT JOIN?",r:"Protege a la tabla del FROM, sale aunque no tenga pareja",h:"LEFT protege al FROM"},
  {q:"TEORÍA 4/10 - ¿Qué hace RIGHT JOIN?",r:"Protege a la tabla del JOIN, sale aunque no tenga pareja",h:"RIGHT protege al JOIN"},
  {q:"TEORÍA 5/10 - ¿Cuál es la izquierda y cuál la derecha?",r:"FROM es la izquierda porque se escribe primero, JOIN es la derecha",h:"FROM izquierda, JOIN derecha"},
  {q:"TEORÍA 6/10 - ¿Cómo es la estructura de JOIN?",r:"FROM tabla1 JOIN tabla2 ON tabla1.id = tabla2.tabla1_id",h:"El puente es id contra tabla_id"},
  {q:"TEORÍA 7/10 - ¿Cuál está CORRECTA para ver nickname y score, solo de los que sí jugaron?",r:"SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id;",h:"INNER + ON"},
  {q:"TEORÍA 8/10 - ¿Cuál está INCORRECTA para nickname y score?",r:"SELECT players.nickname, matches.score FROM players INNER JOIN matches;",h:"Falta ON"},
  {q:"TEORÍA 9/10 - ¿Cuál está CORRECTA para nickname de los que nunca jugaron?",r:"SELECT players.nickname FROM players LEFT JOIN matches ON players.id = matches.player_id WHERE matches.player_id IS NULL;",h:"LEFT + IS NULL"},
  {q:"TEORÍA 10/10 - ¿Cuál está CORRECTA para ver nickname y score, de todas las partidas aunque el jugador ya no exista, usando RIGHT JOIN?",r:"SELECT players.nickname, matches.score FROM players RIGHT JOIN matches ON players.id = matches.player_id;",h:"RIGHT + ON"},
  {q:"Muestra <b>players.nickname, matches.score</b>, solo de los jugadores que sí jugaron. Tipea:",r:"SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id",h:"Solo con partida = INNER",n:1},
  {q:"Muestra <b>players.nickname, matches.score</b>, solo de los que sí jugaron, pero con JOIN a secas, sin escribir INNER. Tipea:",r:"SELECT players.nickname, matches.score FROM players JOIN matches ON players.id = matches.player_id",h:"JOIN corto",n:1},
  {q:"Muestra <b>players.nickname, matches.score</b>, de todos los jugadores, aunque nunca hayan jugado. Tipea:",r:"SELECT players.nickname, matches.score FROM players LEFT JOIN matches ON players.id = matches.player_id",h:"Todos los jugadores = LEFT",n:1},
  {q:"Muestra <b>players.nickname, matches.score</b>, de todas las partidas, aunque el jugador ya no exista, usando RIGHT JOIN. Tipea:",r:"SELECT players.nickname, matches.score FROM players RIGHT JOIN matches ON players.id = matches.player_id",h:"Todas las partidas = RIGHT",n:1},
  {q:"Muestra <b>players.nickname, guilds.name</b>, solo de los jugadores que sí tienen gremio. Tipea:",r:"SELECT players.nickname, guilds.name FROM players INNER JOIN guilds ON players.guild_id = guilds.id",h:"Solo con gremio",n:1},
  {q:"Muestra <b>players.nickname, guilds.name</b>, de todos los jugadores, aunque no tengan gremio. Tipea:",r:"SELECT players.nickname, guilds.name FROM players LEFT JOIN guilds ON players.guild_id = guilds.id",h:"Todos aunque no tengan",n:1},
  {q:"Muestra <b>players.nickname, guilds.name</b>, de todos los gremios, aunque estén vacíos, usando RIGHT JOIN. Tipea:",r:"SELECT players.nickname, guilds.name FROM players RIGHT JOIN guilds ON players.guild_id = guilds.id",h:"Todos los gremios = RIGHT",n:1},
  {q:"Muestra <b>matches.score, players.nickname</b> en ese orden, empezando por las partidas, solo partidas que sí tienen jugador. Tipea:",r:"SELECT matches.score, players.nickname FROM matches INNER JOIN players ON matches.player_id = players.id",h:"Empieza en matches",n:1},
  {q:"Muestra <b>matches.score, players.nickname</b> en ese orden, de todas las partidas, aunque el jugador ya no exista. Tipea:",r:"SELECT matches.score, players.nickname FROM matches LEFT JOIN players ON matches.player_id = players.id",h:"Todas las partidas = LEFT desde matches",n:1},
  {q:"Muestra <b>matches.score, players.nickname</b> en ese orden, de todos los jugadores, aunque nunca hayan jugado, usando RIGHT JOIN. Tipea:",r:"SELECT matches.score, players.nickname FROM matches RIGHT JOIN players ON matches.player_id = players.id",h:"Todos los jugadores = RIGHT",n:1},
  {q:"Muestra <b>warriors.nickname, guilds.name</b>, solo guerreros que sí tienen gremio. Tipea:",r:"SELECT warriors.nickname, guilds.name FROM warriors INNER JOIN guilds ON warriors.guild_id = guilds.id",h:"Warriors con gremio",n:1},
  {q:"Muestra <b>warriors.nickname, guilds.name</b>, de todos los guerreros, aunque no tengan gremio. Tipea:",r:"SELECT warriors.nickname, guilds.name FROM warriors LEFT JOIN guilds ON warriors.guild_id = guilds.id",h:"Todos los guerreros",n:1},
  {q:"Muestra <b>guilds.name, players.nickname</b> en ese orden, empezando por los gremios, solo gremios que sí tienen jugadores. Tipea:",r:"SELECT guilds.name, players.nickname FROM guilds INNER JOIN players ON guilds.id = players.guild_id",h:"Empieza en guilds",n:1},
  {q:"Muestra <b>guilds.name, players.nickname</b> en ese orden, de todos los gremios, aunque estén vacíos. Tipea:",r:"SELECT guilds.name, players.nickname FROM guilds LEFT JOIN players ON guilds.id = players.guild_id",h:"Todos los gremios = LEFT desde guilds",n:1},
  {q:"Muestra <b>players.nickname, matches.score</b>, solo partidas con más de 100 puntos. Tipea:",r:"SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id WHERE matches.score > 100",h:"JOIN + WHERE",n:2},
  {q:"Muestra <b>players.nickname, matches.score</b>, solo partidas con menos de 100 puntos. Tipea:",r:"SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id WHERE matches.score < 100",h:"JOIN + WHERE",n:2},
  {q:"Muestra <b>players.nickname, matches.score</b>, solo partidas de 100 puntos o más. Tipea:",r:"SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id WHERE matches.score >= 100",h:"JOIN + WHERE",n:2},
  {q:"Muestra <b>players.nickname, matches.score</b>, solo de jugadores nivel mayor a 10 que sí jugaron. Tipea:",r:"SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id WHERE players.level > 10",h:"WHERE en players",n:2},
  {q:"Muestra <b>players.nickname, matches.score</b>, solo de jugadores nivel menor a 15 que sí jugaron. Tipea:",r:"SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id WHERE players.level < 15",h:"WHERE en players",n:2},
  {q:"Muestra <b>players.nickname, matches.score</b>, solo partidas de más de 150 puntos, con JOIN a secas. Tipea:",r:"SELECT players.nickname, matches.score FROM players JOIN matches ON players.id = matches.player_id WHERE matches.score > 150",h:"JOIN corto + WHERE",n:2},
  {q:"Muestra <b>players.nickname, guilds.name</b>, solo de los del gremio con id 1. Tipea:",r:"SELECT players.nickname, guilds.name FROM players INNER JOIN guilds ON players.guild_id = guilds.id WHERE guilds.id = 1",h:"WHERE en guilds",n:2},
  {q:"Muestra <b>players.nickname, guilds.name</b>, solo jugadores con gremio y nivel mayor a 10. Tipea:",r:"SELECT players.nickname, guilds.name FROM players INNER JOIN guilds ON players.guild_id = guilds.id WHERE players.level > 10",h:"Con gremio + nivel",n:2},
  {q:"Muestra <b>players.nickname, matches.fecha</b>, solo de los que sí jugaron. Tipea:",r:"SELECT players.nickname, matches.fecha FROM players INNER JOIN matches ON players.id = matches.player_id",h:"Nickname + fecha",n:2},
  {q:"Muestra <b>players.nickname, matches.score, matches.fecha</b> en ese orden, solo de los que sí jugaron. Tipea:",r:"SELECT players.nickname, matches.score, matches.fecha FROM players INNER JOIN matches ON players.id = matches.player_id",h:"3 columnas",n:2},
  {q:"Muestra <b>players.id, players.nickname, matches.score</b> en ese orden, solo de los que sí jugaron. Tipea:",r:"SELECT players.id, players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id",h:"3 columnas",n:2},
  {q:"Muestra <b>players.nickname AS jugador, matches.score AS puntos</b>, solo de los que sí jugaron. Tipea:",r:"SELECT players.nickname AS jugador, matches.score AS puntos FROM players INNER JOIN matches ON players.id = matches.player_id",h:"JOIN + AS",n:2},
  {q:"Muestra <b>players.nickname AS jugador, guilds.name AS gremio</b>, solo de los que sí tienen gremio. Tipea:",r:"SELECT players.nickname AS jugador, guilds.name AS gremio FROM players INNER JOIN guilds ON players.guild_id = guilds.id",h:"JOIN + AS",n:2},
  {q:"Muestra <b>players.nickname</b>, solo de los que nunca jugaron. Tipea:",r:"SELECT players.nickname FROM players LEFT JOIN matches ON players.id = matches.player_id WHERE matches.player_id IS NULL",h:"Nunca jugó = LEFT + IS NULL",n:3},
  {q:"Muestra <b>players.nickname, matches.score</b>, solo de los que nunca jugaron, que el score salga vacío. Tipea:",r:"SELECT players.nickname, matches.score FROM players LEFT JOIN matches ON players.id = matches.player_id WHERE matches.score IS NULL",h:"LEFT + IS NULL",n:3},
  {q:"Muestra <b>players.nickname, guilds.name</b>, solo de los que no tienen gremio. Tipea:",r:"SELECT players.nickname, guilds.name FROM players LEFT JOIN guilds ON players.guild_id = guilds.id WHERE guilds.name IS NULL",h:"Sin gremio",n:3},
  {q:"Muestra <b>guilds.name</b>, solo de los gremios vacíos, sin ningún jugador. Tipea:",r:"SELECT guilds.name FROM guilds LEFT JOIN players ON guilds.id = players.guild_id WHERE players.id IS NULL",h:"Gremio vacío",n:3},
  {q:"Muestra <b>players.nickname, matches.score, players.level</b> en ese orden, de todos los jugadores aunque nunca hayan jugado. Tipea:",r:"SELECT players.nickname, matches.score, players.level FROM players LEFT JOIN matches ON players.id = matches.player_id",h:"3 columnas LEFT",n:3},
  {q:"Muestra <b>players.nickname, matches.score, players.level</b> en ese orden, de todas las partidas aunque el jugador ya no exista, usando RIGHT JOIN. Tipea:",r:"SELECT players.nickname, matches.score, players.level FROM players RIGHT JOIN matches ON players.id = matches.player_id",h:"3 columnas RIGHT",n:3},
  {q:"Muestra <b>warriors.nickname, warriors.power, guilds.name</b> en ese orden, solo guerreros con gremio y poder mayor a 80. Tipea:",r:"SELECT warriors.nickname, warriors.power, guilds.name FROM warriors INNER JOIN guilds ON warriors.guild_id = guilds.id WHERE warriors.power > 80",h:"Fuertes con gremio",n:3},
  {q:"Muestra <b>players.nickname, matches.score</b>, solo partidas de más de 100 puntos de jugadores nivel mayor a 10. Tipea:",r:"SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id WHERE matches.score > 100 AND players.level > 10",h:"WHERE + AND",n:3},
  {q:"Muestra <b>players.nickname, matches.score</b>, solo partidas después del 2024-01-01. Tipea:",r:"SELECT players.nickname, matches.score FROM players INNER JOIN matches ON players.id = matches.player_id WHERE matches.fecha > '2024-01-01'",h:"JOIN + fecha",n:3},
  {q:"Muestra <b>players.nickname, matches.score</b>, de todos los jugadores nivel 15 o más, aunque nunca hayan jugado. Tipea:",r:"SELECT players.nickname, matches.score FROM players LEFT JOIN matches ON players.id = matches.player_id WHERE players.level >= 15",h:"LEFT + WHERE",n:3},
  {q:"Muestra <b>warriors.nickname, guilds.name</b>, de todos los gremios, aunque no tengan guerreros, usando RIGHT JOIN. Tipea:",r:"SELECT warriors.nickname, guilds.name FROM warriors RIGHT JOIN guilds ON warriors.guild_id = guilds.id",h:"Todos los gremios = RIGHT",n:3},
  {q:"BOSS: Muestra <b>players.nickname, guilds.name, matches.score</b> en ese orden, solo jugadores que sí tienen gremio, sí jugaron, y sacaron más de 100 puntos. Tipea:",r:"SELECT players.nickname, guilds.name, matches.score FROM players INNER JOIN guilds ON players.guild_id = guilds.id INNER JOIN matches ON players.id = matches.player_id WHERE matches.score > 100",h:"BOSS doble JOIN",n:3}
],
autojoin: [
  {q:"TEORÍA 1/10 - Tablas: assassins(id, nickname, level, mentor_id, guild_id), players(id, nickname, level, guild_id, referido_id, created_at). ¿Qué es AUTOJOIN?",r:"Una tabla que se junta consigo misma",h:"AUTOJOIN = consigo misma"},
  {q:"TEORÍA 2/10 - ¿Para qué sirve AUTOJOIN aquí?",r:"Para ver cada assassin y su mentor",h:"Assassin y mentor"},
  {q:"TEORÍA 3/10 - ¿Por qué necesitas 2 alias a y b?",r:"Porque es la misma tabla 2 veces, si no se confunde",h:"2 alias"},
  {q:"TEORÍA 4/10 - ¿Cómo es la estructura de AUTOJOIN?",r:"FROM assassins a JOIN assassins b ON a.mentor_id = b.id",h:"a y b + ON"},
  {q:"TEORÍA 5/10 - ¿Qué significa ON a.mentor_id = b.id?",r:"El mentor de a es b",h:"ON mentor"},
  {q:"TEORÍA 6/10 - ¿Cuál está CORRECTA?",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id;",h:"AUTOJOIN a y b"},
  {q:"TEORÍA 7/10 - ¿Cuál está INCORRECTA?",r:"SELECT nickname AS assassin, nickname AS mentor FROM assassins JOIN assassins ON mentor_id = id;",h:"Sin alias se confunde"},
  {q:"TEORÍA 8/10 - ¿Cuál está CORRECTA con LEFT JOIN?",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id;",h:"LEFT AUTOJOIN"},
  {q:"TEORÍA 9/10 - ¿Cuál está CORRECTA para sin mentor?",r:"SELECT a.nickname AS assassin FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id WHERE b.id IS NULL;",h:"LEFT + IS NULL"},
  {q:"TEORÍA 10/10 - ¿Cuál está INCORRECTA?",r:"SELECT a.nickname FROM assassins a JOIN assassins b;",h:"Falta ON"},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. assassins a JOIN assassins b pegando <b>a.mentor_id = b.id</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id",h:"AUTOJOIN",n:1},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. assassins a INNER JOIN assassins b pegando <b>a.mentor_id = b.id</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a INNER JOIN assassins b ON a.mentor_id = b.id",h:"INNER AUTOJOIN",n:1},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. assassins a LEFT JOIN assassins b pegando <b>a.mentor_id = b.id</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id",h:"LEFT AUTOJOIN",n:1},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. assassins a RIGHT JOIN assassins b pegando <b>a.mentor_id = b.id</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a RIGHT JOIN assassins b ON a.mentor_id = b.id",h:"RIGHT AUTOJOIN",n:1},
  {q:"Muestra <b>a.nickname AS jugador, b.nickname AS referido_por</b>. players a JOIN players b pegando <b>a.referido_id = b.id</b>. Tipea:",r:"SELECT a.nickname AS jugador, b.nickname AS referido_por FROM players a JOIN players b ON a.referido_id = b.id",h:"AUTOJOIN referido",n:1},
  {q:"Muestra <b>a.nickname AS jugador, b.nickname AS referido_por</b>. players a LEFT JOIN players b pegando <b>a.referido_id = b.id</b>. Tipea:",r:"SELECT a.nickname AS jugador, b.nickname AS referido_por FROM players a LEFT JOIN players b ON a.referido_id = b.id",h:"LEFT referido",n:1},
  {q:"Muestra <b>x.nickname AS assassin, y.nickname AS mentor</b>. assassins x JOIN assassins y pegando <b>x.mentor_id = y.id</b>. Tipea:",r:"SELECT x.nickname AS assassin, y.nickname AS mentor FROM assassins x JOIN assassins y ON x.mentor_id = y.id",h:"Alias x y",n:1},
  {q:"Muestra <b>a1.nickname AS assassin, a2.nickname AS mentor</b>. assassins a1 JOIN assassins a2 pegando <b>a1.mentor_id = a2.id</b>. Tipea:",r:"SELECT a1.nickname AS assassin, a2.nickname AS mentor FROM assassins a1 JOIN assassins a2 ON a1.mentor_id = a2.id",h:"Alias a1 a2",n:1},
  {q:"Muestra <b>a.id, a.nickname AS assassin, b.nickname AS mentor</b> en ese orden. JOIN pegando <b>a.mentor_id = b.id</b>. Tipea:",r:"SELECT a.id, a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id",h:"3 columnas",n:2},
  {q:"Muestra <b>a.nickname AS assassin, a.level, b.nickname AS mentor</b> en ese orden. JOIN pegando <b>a.mentor_id = b.id</b>. Tipea:",r:"SELECT a.nickname AS assassin, a.level, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id",h:"3 columnas",n:2},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor, b.level AS level_mentor</b> en ese orden. JOIN pegando <b>a.mentor_id = b.id</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor, b.level AS level_mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id",h:"3 columnas",n:2},
  {q:"Muestra <b>a.nickname AS assassin, a.level, b.level AS level_mentor</b> en ese orden. JOIN pegando <b>a.mentor_id = b.id</b>. Tipea:",r:"SELECT a.nickname AS assassin, a.level, b.level AS level_mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id",h:"3 columnas",n:2},
  {q:"Muestra <b>a.id, b.id AS mentor_id</b> en ese orden. JOIN pegando <b>a.mentor_id = b.id</b>. Tipea:",r:"SELECT a.id, b.id AS mentor_id FROM assassins a JOIN assassins b ON a.mentor_id = b.id",h:"IDs",n:2},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. JOIN pegando <b>a.mentor_id = b.id</b>, donde <b>b.level > 15</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id WHERE b.level > 15",h:"AUTOJOIN + WHERE",n:2},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. JOIN pegando <b>a.mentor_id = b.id</b>, donde <b>a.level > 10</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id WHERE a.level > 10",h:"AUTOJOIN + WHERE",n:2},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. JOIN pegando <b>a.mentor_id = b.id</b>, donde <b>a.level < 15</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id WHERE a.level < 15",h:"AUTOJOIN + WHERE",n:2},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. JOIN pegando <b>a.mentor_id = b.id</b>, donde <b>a.guild_id = 1</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id WHERE a.guild_id = 1",h:"AUTOJOIN + WHERE",n:2},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. JOIN pegando <b>a.mentor_id = b.id</b> ORDER BY <b>assassin ASC</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id ORDER BY assassin ASC",h:"AUTOJOIN + ORDER",n:2},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. JOIN pegando <b>a.mentor_id = b.id</b> ORDER BY <b>mentor ASC</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id ORDER BY mentor ASC",h:"AUTOJOIN + ORDER",n:2},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. JOIN pegando <b>a.mentor_id = b.id</b> LIMIT <b>5</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id LIMIT 5",h:"AUTOJOIN + LIMIT",n:2},
  {q:"Muestra <b>a.nickname AS assassin</b> donde <b>a.mentor_id IS NULL</b>, sin JOIN. Tipea:",r:"SELECT a.nickname AS assassin FROM assassins a WHERE a.mentor_id IS NULL",h:"IS NULL directo",n:2},
  {q:"Muestra <b>a.nickname AS jugador</b> donde <b>a.referido_id IS NULL</b>, sin JOIN. Tipea:",r:"SELECT a.nickname AS jugador FROM players a WHERE a.referido_id IS NULL",h:"Sin referido",n:2},
  {q:"Muestra <b>COUNT(*)</b> de assassins a JOIN assassins b pegando <b>a.mentor_id = b.id</b>. Tipea:",r:"SELECT COUNT(*) FROM assassins a JOIN assassins b ON a.mentor_id = b.id",h:"COUNT AUTOJOIN",n:2},
  {q:"Muestra <b>a.nickname AS assassin</b> sin mentor. LEFT JOIN pegando <b>a.mentor_id = b.id</b>, donde <b>b.id IS NULL</b>. Tipea:",r:"SELECT a.nickname AS assassin FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id WHERE b.id IS NULL",h:"Sin mentor",n:3},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. JOIN pegando <b>a.mentor_id = b.id</b>, donde <b>a.guild_id = b.guild_id</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id WHERE a.guild_id = b.guild_id",h:"Mismo guild",n:3},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. JOIN pegando <b>a.mentor_id = b.id</b> ORDER BY <b>assassin ASC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id ORDER BY assassin ASC LIMIT 5",h:"ORDER + LIMIT",n:3},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. LEFT JOIN pegando <b>a.mentor_id = b.id</b>, donde <b>a.level > 10</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id WHERE a.level > 10",h:"LEFT + WHERE",n:3},
  {q:"Muestra <b>b.nickname AS mentor, COUNT(*) AS total</b>. JOIN pegando <b>a.mentor_id = b.id</b> GROUP BY <b>b.nickname</b>. Tipea:",r:"SELECT b.nickname AS mentor, COUNT(*) AS total FROM assassins a JOIN assassins b ON a.mentor_id = b.id GROUP BY b.nickname",h:"AUTOJOIN + GROUP BY",n:3},
  {q:"Muestra <b>b.nickname AS mentor, COUNT(*) AS total</b>. JOIN pegando <b>a.mentor_id = b.id</b> GROUP BY <b>b.nickname</b> ORDER BY <b>total DESC</b>. Tipea:",r:"SELECT b.nickname AS mentor, COUNT(*) AS total FROM assassins a JOIN assassins b ON a.mentor_id = b.id GROUP BY b.nickname ORDER BY total DESC",h:"GROUP + ORDER",n:3},
  {q:"Muestra <b>b.nickname AS referido_por, COUNT(*) AS total</b>. players a JOIN players b pegando <b>a.referido_id = b.id</b> GROUP BY <b>b.nickname</b>. Tipea:",r:"SELECT b.nickname AS referido_por, COUNT(*) AS total FROM players a JOIN players b ON a.referido_id = b.id GROUP BY b.nickname",h:"Referidos por jugador",n:3},
  {q:"Muestra <b>a.nickname AS assassin, b.level AS level_mentor</b>. JOIN pegando <b>a.mentor_id = b.id</b>, donde <b>b.level > a.level</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.level AS level_mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id WHERE b.level > a.level",h:"Comparar a y b",n:3},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor, a.guild_id</b> en ese orden. LEFT JOIN pegando <b>a.mentor_id = b.id</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor, a.guild_id FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id",h:"LEFT 3 columnas",n:3},
  {q:"Muestra <b>a.guild_id, COUNT(*) AS total</b>. JOIN pegando <b>a.mentor_id = b.id</b> GROUP BY <b>a.guild_id</b>. Tipea:",r:"SELECT a.guild_id, COUNT(*) AS total FROM assassins a JOIN assassins b ON a.mentor_id = b.id GROUP BY a.guild_id",h:"GROUP guild_id",n:3},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. JOIN pegando <b>a.mentor_id = b.id</b>, donde <b>a.level > 10 AND b.level > 10</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id WHERE a.level > 10 AND b.level > 10",h:"WHERE + AND",n:3},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. LEFT JOIN pegando <b>a.mentor_id = b.id</b> ORDER BY <b>a.level DESC</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id ORDER BY a.level DESC",h:"LEFT + ORDER",n:3},
  {q:"Muestra <b>b.nickname AS mentor, COUNT(*) AS total</b>. LEFT JOIN pegando <b>a.mentor_id = b.id</b> GROUP BY <b>b.nickname</b>. Tipea:",r:"SELECT b.nickname AS mentor, COUNT(*) AS total FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id GROUP BY b.nickname",h:"LEFT + GROUP",n:3},
  {q:"Muestra <b>a.nickname AS assassin, b.nickname AS mentor</b>. JOIN pegando <b>a.mentor_id = b.id</b> ORDER BY <b>b.level DESC</b> LIMIT <b>3</b>. Tipea:",r:"SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a JOIN assassins b ON a.mentor_id = b.id ORDER BY b.level DESC LIMIT 3",h:"ORDER + LIMIT",n:3},
  {q:"Muestra <b>a.nickname AS assassin, COALESCE(b.nickname, 'SIN MENTOR') AS mentor</b>. LEFT JOIN pegando <b>a.mentor_id = b.id</b>. Tipea:",r:"SELECT a.nickname AS assassin, COALESCE(b.nickname, 'SIN MENTOR') AS mentor FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id",h:"LEFT + COALESCE",n:3},
  {q:"BOSS: Muestra <b>b.nickname AS mentor, COUNT(*) AS total</b>. JOIN pegando <b>a.mentor_id = b.id</b> GROUP BY <b>b.nickname</b> ORDER BY <b>total DESC</b> LIMIT <b>3</b>. Tipea:",r:"SELECT b.nickname AS mentor, COUNT(*) AS total FROM assassins a JOIN assassins b ON a.mentor_id = b.id GROUP BY b.nickname ORDER BY total DESC LIMIT 3",h:"BOSS AUTOJOIN",n:3}
],
union: [
  {q:"TEORÍA 1/10 - Tablas: players(id, nickname, level, guild_id), warriors(id, nickname, level, power, guild_id), assassins(id, nickname, level, mentor_id, guild_id), guilds(id, name), matches(id, player_id, score, fecha). ¿Qué hace UNION?",r:"Pega 2 resultados uno abajo del otro y quita duplicados",h:"UNION sin duplicados"},
  {q:"TEORÍA 2/10 - ¿Qué hace UNION ALL?",r:"Pega 2 resultados y deja duplicados",h:"UNION ALL con duplicados"},
  {q:"TEORÍA 3/10 - ¿Qué necesitan las 2 consultas para UNION?",r:"Las mismas columnas, en el mismo orden",h:"Mismas columnas"},
  {q:"TEORÍA 4/10 - ¿Diferencia JOIN y UNION?",r:"JOIN pega de lado, más columnas. UNION pega para abajo, más filas",h:"Lado contra abajo"},
  {q:"TEORÍA 5/10 - ¿Qué hace INTERSECT y EXCEPT?",r:"INTERSECT solo los que están en las 2, EXCEPT en la primera pero no en la segunda",h:"INTERSECT y EXCEPT"},
  {q:"TEORÍA 6/10 - ¿Cuál está CORRECTA?",r:"SELECT nickname FROM players UNION SELECT nickname FROM warriors;",h:"UNION con 2 SELECT"},
  {q:"TEORÍA 7/10 - ¿Cuál está INCORRECTA?",r:"SELECT nickname FROM players UNION warriors;",h:"Falta otro SELECT"},
  {q:"TEORÍA 8/10 - ¿Cuál está CORRECTA con UNION ALL?",r:"SELECT nickname FROM players UNION ALL SELECT nickname FROM warriors;",h:"UNION ALL"},
  {q:"TEORÍA 9/10 - ¿Cuál está CORRECTA con ORDER BY?",r:"SELECT nickname FROM players UNION SELECT nickname FROM warriors ORDER BY nickname ASC;",h:"ORDER BY al final"},
  {q:"TEORÍA 10/10 - ¿Cuál está INCORRECTA?",r:"SELECT nickname, level FROM players UNION SELECT nickname FROM warriors;",h:"Distinto número de columnas"},
  {q:"Muestra <b>nickname</b> de players UNION <b>nickname</b> de warriors. Tipea:",r:"SELECT nickname FROM players UNION SELECT nickname FROM warriors",h:"UNION",n:1},
  {q:"Muestra <b>nickname</b> de players UNION ALL <b>nickname</b> de warriors. Tipea:",r:"SELECT nickname FROM players UNION ALL SELECT nickname FROM warriors",h:"UNION ALL",n:1},
  {q:"Muestra <b>nickname</b> de warriors UNION <b>nickname</b> de players. Tipea:",r:"SELECT nickname FROM warriors UNION SELECT nickname FROM players",h:"UNION al revés",n:1},
  {q:"Muestra <b>nickname</b> de warriors UNION ALL <b>nickname</b> de players. Tipea:",r:"SELECT nickname FROM warriors UNION ALL SELECT nickname FROM players",h:"UNION ALL al revés",n:1},
  {q:"Muestra <b>level</b> de players UNION <b>level</b> de warriors. Tipea:",r:"SELECT level FROM players UNION SELECT level FROM warriors",h:"UNION level",n:1},
  {q:"Muestra <b>level</b> de players UNION ALL <b>level</b> de warriors. Tipea:",r:"SELECT level FROM players UNION ALL SELECT level FROM warriors",h:"UNION ALL level",n:1},
  {q:"Muestra <b>guild_id</b> de players UNION <b>guild_id</b> de warriors. Tipea:",r:"SELECT guild_id FROM players UNION SELECT guild_id FROM warriors",h:"UNION guild_id",n:1},
  {q:"Muestra <b>name</b> de guilds UNION <b>nickname</b> de players. Tipea:",r:"SELECT name FROM guilds UNION SELECT nickname FROM players",h:"guilds + players",n:1},
  {q:"Muestra <b>id</b> de players UNION <b>id</b> de warriors. Tipea:",r:"SELECT id FROM players UNION SELECT id FROM warriors",h:"UNION id",n:1},
  {q:"Muestra <b>score</b> de matches UNION <b>power</b> de warriors. Tipea:",r:"SELECT score FROM matches UNION SELECT power FROM warriors",h:"score + power",n:1},
  {q:"Muestra <b>player_id</b> de matches UNION <b>id</b> de players. Tipea:",r:"SELECT player_id FROM matches UNION SELECT id FROM players",h:"player_id + id",n:1},
  {q:"Muestra <b>nickname, level</b> de players UNION <b>nickname, level</b> de warriors. Tipea:",r:"SELECT nickname, level FROM players UNION SELECT nickname, level FROM warriors",h:"2 columnas",n:2},
  {q:"Muestra <b>nickname, level</b> de players UNION ALL <b>nickname, level</b> de warriors. Tipea:",r:"SELECT nickname, level FROM players UNION ALL SELECT nickname, level FROM warriors",h:"2 columnas ALL",n:2},
  {q:"Muestra <b>nickname, guild_id</b> de players UNION <b>nickname, guild_id</b> de warriors. Tipea:",r:"SELECT nickname, guild_id FROM players UNION SELECT nickname, guild_id FROM warriors",h:"2 columnas",n:2},
  {q:"Muestra <b>id, nickname</b> de players UNION <b>id, nickname</b> de warriors. Tipea:",r:"SELECT id, nickname FROM players UNION SELECT id, nickname FROM warriors",h:"id + nickname",n:2},
  {q:"Muestra <b>nickname</b> de players donde <b>level > 10</b> UNION <b>nickname</b> de warriors donde <b>power > 80</b>. Tipea:",r:"SELECT nickname FROM players WHERE level > 10 UNION SELECT nickname FROM warriors WHERE power > 80",h:"UNION + WHERE",n:2},
  {q:"Muestra <b>nickname</b> de players donde <b>level < 15</b> UNION <b>nickname</b> de warriors donde <b>power < 80</b>. Tipea:",r:"SELECT nickname FROM players WHERE level < 15 UNION SELECT nickname FROM warriors WHERE power < 80",h:"UNION + WHERE",n:2},
  {q:"Muestra <b>nickname</b> de players donde <b>guild_id = 1</b> UNION <b>nickname</b> de warriors donde <b>guild_id = 1</b>. Tipea:",r:"SELECT nickname FROM players WHERE guild_id = 1 UNION SELECT nickname FROM warriors WHERE guild_id = 1",h:"UNION + guild_id",n:2},
  {q:"Muestra <b>nickname</b> de players UNION <b>nickname</b> de warriors ORDER BY <b>nickname ASC</b>. Tipea:",r:"SELECT nickname FROM players UNION SELECT nickname FROM warriors ORDER BY nickname ASC",h:"UNION + ORDER",n:2},
  {q:"Muestra <b>nickname</b> de players UNION <b>nickname</b> de warriors ORDER BY <b>nickname DESC</b>. Tipea:",r:"SELECT nickname FROM players UNION SELECT nickname FROM warriors ORDER BY nickname DESC",h:"UNION + ORDER",n:2},
  {q:"Muestra <b>nickname</b> de players UNION ALL <b>nickname</b> de warriors ORDER BY <b>nickname ASC</b>. Tipea:",r:"SELECT nickname FROM players UNION ALL SELECT nickname FROM warriors ORDER BY nickname ASC",h:"ALL + ORDER",n:2},
  {q:"Muestra <b>nickname</b> de players UNION <b>nickname</b> de warriors LIMIT <b>5</b>. Tipea:",r:"SELECT nickname FROM players UNION SELECT nickname FROM warriors LIMIT 5",h:"UNION + LIMIT",n:2},
  {q:"Muestra <b>level</b> de players INTERSECT <b>level</b> de warriors. Tipea:",r:"SELECT level FROM players INTERSECT SELECT level FROM warriors",h:"INTERSECT level",n:2},
  {q:"Muestra <b>guild_id</b> de players INTERSECT <b>guild_id</b> de warriors. Tipea:",r:"SELECT guild_id FROM players INTERSECT SELECT guild_id FROM warriors",h:"INTERSECT guild_id",n:2},
  {q:"Muestra <b>guild_id</b> de players EXCEPT <b>guild_id</b> de warriors. Tipea:",r:"SELECT guild_id FROM players EXCEPT SELECT guild_id FROM warriors",h:"EXCEPT guild_id",n:2},
  {q:"Muestra <b>nickname</b> de players EXCEPT <b>nickname</b> de warriors. Tipea:",r:"SELECT nickname FROM players EXCEPT SELECT nickname FROM warriors",h:"EXCEPT",n:2},
  {q:"Muestra <b>nickname</b> de warriors EXCEPT <b>nickname</b> de players. Tipea:",r:"SELECT nickname FROM warriors EXCEPT SELECT nickname FROM players",h:"EXCEPT al revés",n:2},
  {q:"Muestra <b>nickname AS nombre, 'PLAYER' AS tipo</b> de players UNION ALL <b>nickname AS nombre, 'WARRIOR' AS tipo</b> de warriors. Tipea:",r:"SELECT nickname AS nombre, 'PLAYER' AS tipo FROM players UNION ALL SELECT nickname AS nombre, 'WARRIOR' AS tipo FROM warriors",h:"Columna tipo",n:3},
  {q:"Muestra <b>nickname AS nombre, 'PLAYER' AS tipo</b> de players UNION ALL <b>nickname AS nombre, 'ASSASSIN' AS tipo</b> de assassins. Tipea:",r:"SELECT nickname AS nombre, 'PLAYER' AS tipo FROM players UNION ALL SELECT nickname AS nombre, 'ASSASSIN' AS tipo FROM assassins",h:"Columna tipo",n:3},
  {q:"Muestra <b>nickname</b> de players UNION <b>nickname</b> de warriors ORDER BY <b>nickname ASC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT nickname FROM players UNION SELECT nickname FROM warriors ORDER BY nickname ASC LIMIT 5",h:"ORDER + LIMIT",n:3},
  {q:"Muestra <b>nickname</b> de players UNION <b>nickname</b> de warriors UNION <b>nickname</b> de assassins. Tipea:",r:"SELECT nickname FROM players UNION SELECT nickname FROM warriors UNION SELECT nickname FROM assassins",h:"Triple UNION",n:3},
  {q:"Muestra <b>nickname</b> de players UNION ALL <b>nickname</b> de warriors UNION ALL <b>nickname</b> de assassins. Tipea:",r:"SELECT nickname FROM players UNION ALL SELECT nickname FROM warriors UNION ALL SELECT nickname FROM assassins",h:"Triple ALL",n:3},
  {q:"Muestra <b>nickname</b> de players donde <b>level >= 15</b> UNION ALL <b>nickname</b> de warriors donde <b>level >= 15</b>. Tipea:",r:"SELECT nickname FROM players WHERE level >= 15 UNION ALL SELECT nickname FROM warriors WHERE level >= 15",h:"ALL + WHERE",n:3},
  {q:"Muestra <b>nickname, level</b> de players donde <b>level > 10</b> UNION <b>nickname, level</b> de warriors donde <b>level > 10</b>. Tipea:",r:"SELECT nickname, level FROM players WHERE level > 10 UNION SELECT nickname, level FROM warriors WHERE level > 10",h:"2 col + WHERE",n:3},
  {q:"Muestra <b>nickname AS nombre, level</b> de players UNION <b>nickname AS nombre, level</b> de warriors ORDER BY <b>level DESC</b>. Tipea:",r:"SELECT nickname AS nombre, level FROM players UNION SELECT nickname AS nombre, level FROM warriors ORDER BY level DESC",h:"AS + ORDER",n:3},
  {q:"Muestra <b>nickname</b> de players donde <b>guild_id IS NULL</b> UNION <b>nickname</b> de warriors donde <b>guild_id IS NULL</b>. Tipea:",r:"SELECT nickname FROM players WHERE guild_id IS NULL UNION SELECT nickname FROM warriors WHERE guild_id IS NULL",h:"UNION + IS NULL",n:3},
  {q:"Muestra <b>guild_id</b> de players INTERSECT <b>guild_id</b> de warriors ORDER BY <b>guild_id ASC</b>. Tipea:",r:"SELECT guild_id FROM players INTERSECT SELECT guild_id FROM warriors ORDER BY guild_id ASC",h:"INTERSECT + ORDER",n:3},
  {q:"Muestra <b>nickname</b> de players EXCEPT <b>nickname</b> de warriors ORDER BY <b>nickname ASC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT nickname FROM players EXCEPT SELECT nickname FROM warriors ORDER BY nickname ASC LIMIT 5",h:"EXCEPT + ORDER + LIMIT",n:3},
  {q:"BOSS: Muestra <b>nickname AS nombre, level, 'PLAYER' AS tipo</b> de players donde <b>level > 10</b> UNION ALL <b>nickname AS nombre, level, 'WARRIOR' AS tipo</b> de warriors donde <b>power > 80</b> ORDER BY <b>level DESC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT nickname AS nombre, level, 'PLAYER' AS tipo FROM players WHERE level > 10 UNION ALL SELECT nickname AS nombre, level, 'WARRIOR' AS tipo FROM warriors WHERE power > 80 ORDER BY level DESC LIMIT 5",h:"BOSS UNION",n:3}
],
subquery: [
  {q:"TEORÍA 1/10 - Tablas: players(id, nickname, level, guild_id, referido_id, created_at), assassins(id, nickname, level, mentor_id, guild_id), warriors(id, nickname, level, power, guild_id), guilds(id, name), matches(id, player_id, score, fecha), champions(id, nickname, level), gods(id, nickname, level). ¿Qué es una subquery?",r:"Una consulta adentro de otra consulta",h:"Consulta adentro de otra"},
  {q:"TEORÍA 2/10 - ¿Dónde va la subquery?",r:"Entre paréntesis, casi siempre en WHERE",h:"Entre paréntesis"},
  {q:"TEORÍA 3/10 - ¿Qué hace level > (SELECT AVG(level) FROM players)?",r:"Compara tu level contra el promedio de todos",h:"Contra el promedio"},
  {q:"TEORÍA 4/10 - ¿Cuándo usas IN y cuándo = con subquery?",r:"IN cuando regresa varios ids, = cuando regresa un solo valor",h:"IN varios, = uno"},
  {q:"TEORÍA 5/10 - ¿Qué hace EXISTS?",r:"Pregunta si la subquery regresa al menos una fila",h:"EXISTS al menos una"},
  {q:"TEORÍA 6/10 - ¿Cuál está CORRECTA?",r:"SELECT * FROM players WHERE level > (SELECT AVG(level) FROM players);",h:"Subquery promedio"},
  {q:"TEORÍA 7/10 - ¿Cuál está INCORRECTA?",r:"SELECT * FROM players WHERE level > SELECT AVG(level) FROM players;",h:"Faltan paréntesis"},
  {q:"TEORÍA 8/10 - ¿Cuál está CORRECTA con IN?",r:"SELECT * FROM players WHERE guild_id IN (SELECT id FROM guilds);",h:"IN + subquery"},
  {q:"TEORÍA 9/10 - ¿Cuál está CORRECTA con EXISTS?",r:"SELECT * FROM players WHERE EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id);",h:"EXISTS correlacionada"},
  {q:"TEORÍA 10/10 - ¿Cuál está INCORRECTA?",r:"SELECT * FROM players WHERE guild_id = (SELECT id FROM guilds);",h:"Varios ids van con IN, no ="},
  {q:"Muestra * de players donde <b>level > (SELECT AVG(level) FROM players)</b>. Tipea:",r:"SELECT * FROM players WHERE level > (SELECT AVG(level) FROM players)",h:"Subquery AVG",n:1},
  {q:"Muestra * de assassins donde <b>level > (SELECT AVG(level) FROM assassins)</b>. Tipea:",r:"SELECT * FROM assassins WHERE level > (SELECT AVG(level) FROM assassins)",h:"Subquery AVG",n:1},
  {q:"Muestra * de warriors donde <b>power > (SELECT AVG(power) FROM warriors)</b>. Tipea:",r:"SELECT * FROM warriors WHERE power > (SELECT AVG(power) FROM warriors)",h:"Subquery AVG",n:1},
  {q:"Muestra * de matches donde <b>score > (SELECT AVG(score) FROM matches)</b>. Tipea:",r:"SELECT * FROM matches WHERE score > (SELECT AVG(score) FROM matches)",h:"Subquery AVG",n:1},
  {q:"Muestra * de players donde <b>level = (SELECT MAX(level) FROM players)</b>. Tipea:",r:"SELECT * FROM players WHERE level = (SELECT MAX(level) FROM players)",h:"Subquery MAX",n:1},
  {q:"Muestra * de assassins donde <b>level = (SELECT MAX(level) FROM assassins)</b>. Tipea:",r:"SELECT * FROM assassins WHERE level = (SELECT MAX(level) FROM assassins)",h:"Subquery MAX",n:1},
  {q:"Muestra * de warriors donde <b>power = (SELECT MAX(power) FROM warriors)</b>. Tipea:",r:"SELECT * FROM warriors WHERE power = (SELECT MAX(power) FROM warriors)",h:"Subquery MAX",n:1},
  {q:"Muestra * de players donde <b>level = (SELECT MIN(level) FROM players)</b>. Tipea:",r:"SELECT * FROM players WHERE level = (SELECT MIN(level) FROM players)",h:"Subquery MIN",n:1},
  {q:"Muestra * de players donde <b>guild_id IN (SELECT id FROM guilds)</b>. Tipea:",r:"SELECT * FROM players WHERE guild_id IN (SELECT id FROM guilds)",h:"IN subquery",n:1},
  {q:"Muestra * de assassins donde <b>guild_id IN (SELECT id FROM guilds)</b>. Tipea:",r:"SELECT * FROM assassins WHERE guild_id IN (SELECT id FROM guilds)",h:"IN subquery",n:1},
  {q:"Muestra * de players donde <b>id IN (SELECT player_id FROM matches)</b>. Tipea:",r:"SELECT * FROM players WHERE id IN (SELECT player_id FROM matches)",h:"IN matches",n:1},
  {q:"Muestra * de players donde <b>id NOT IN (SELECT player_id FROM matches)</b>. Tipea:",r:"SELECT * FROM players WHERE id NOT IN (SELECT player_id FROM matches)",h:"NOT IN",n:1},
  {q:"Muestra * de players donde <b>EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id)</b>. Tipea:",r:"SELECT * FROM players WHERE EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id)",h:"EXISTS",n:2},
  {q:"Muestra * de players donde <b>NOT EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id)</b>. Tipea:",r:"SELECT * FROM players WHERE NOT EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id)",h:"NOT EXISTS",n:2},
  {q:"Muestra * de assassins donde <b>id IN (SELECT mentor_id FROM assassins)</b>. Tipea:",r:"SELECT * FROM assassins WHERE id IN (SELECT mentor_id FROM assassins)",h:"IN mentor",n:2},
  {q:"Muestra * de assassins donde <b>id NOT IN (SELECT mentor_id FROM assassins WHERE mentor_id IS NOT NULL)</b>. Tipea:",r:"SELECT * FROM assassins WHERE id NOT IN (SELECT mentor_id FROM assassins WHERE mentor_id IS NOT NULL)",h:"NOT IN + NULL ojo",n:2},
  {q:"Muestra * de guilds donde <b>EXISTS (SELECT 1 FROM players WHERE players.guild_id = guilds.id)</b>. Tipea:",r:"SELECT * FROM guilds WHERE EXISTS (SELECT 1 FROM players WHERE players.guild_id = guilds.id)",h:"EXISTS guilds",n:2},
  {q:"Muestra * de guilds donde <b>NOT EXISTS (SELECT 1 FROM players WHERE players.guild_id = guilds.id)</b>. Tipea:",r:"SELECT * FROM guilds WHERE NOT EXISTS (SELECT 1 FROM players WHERE players.guild_id = guilds.id)",h:"NOT EXISTS guilds",n:2},
  {q:"Muestra * de players donde <b>level > (SELECT AVG(level) FROM champions)</b>. Tipea:",r:"SELECT * FROM players WHERE level > (SELECT AVG(level) FROM champions)",h:"Subquery otra tabla",n:2},
  {q:"Muestra * de champions donde <b>level > (SELECT AVG(level) FROM players)</b>. Tipea:",r:"SELECT * FROM champions WHERE level > (SELECT AVG(level) FROM players)",h:"Subquery otra tabla",n:2},
  {q:"Muestra * de gods donde <b>level > (SELECT MAX(level) FROM champions)</b>. Tipea:",r:"SELECT * FROM gods WHERE level > (SELECT MAX(level) FROM champions)",h:"Gods vs champions",n:2},
  {q:"Muestra * de players donde <b>guild_id = (SELECT MIN(id) FROM guilds)</b>. Tipea:",r:"SELECT * FROM players WHERE guild_id = (SELECT MIN(id) FROM guilds)",h:"Subquery un solo valor",n:2},
  {q:"Muestra * de matches donde <b>player_id IN (SELECT id FROM players WHERE level > 15)</b>. Tipea:",r:"SELECT * FROM matches WHERE player_id IN (SELECT id FROM players WHERE level > 15)",h:"IN con WHERE",n:2},
  {q:"Muestra * de warriors donde <b>guild_id IN (SELECT guild_id FROM assassins)</b>. Tipea:",r:"SELECT * FROM warriors WHERE guild_id IN (SELECT guild_id FROM assassins)",h:"IN otra tabla",n:2},
  {q:"Muestra * de players donde <b>level > (SELECT MIN(level) FROM warriors)</b>. Tipea:",r:"SELECT * FROM players WHERE level > (SELECT MIN(level) FROM warriors)",h:"Mayor que el menor warrior",n:2},
  {q:"Muestra <b>nickname, level, (SELECT AVG(level) FROM players) AS prom</b> de players. Tipea:",r:"SELECT nickname, level, (SELECT AVG(level) FROM players) AS prom FROM players",h:"Subquery en SELECT",n:3},
  {q:"Muestra <b>nickname, (SELECT COUNT(*) FROM matches WHERE matches.player_id = players.id) AS partidas</b> de players. Tipea:",r:"SELECT nickname, (SELECT COUNT(*) FROM matches WHERE matches.player_id = players.id) AS partidas FROM players",h:"Correlacionada",n:3},
  {q:"Muestra <b>name, (SELECT COUNT(*) FROM players WHERE players.guild_id = guilds.id) AS miembros</b> de guilds. Tipea:",r:"SELECT name, (SELECT COUNT(*) FROM players WHERE players.guild_id = guilds.id) AS miembros FROM guilds",h:"Correlacionada",n:3},
  {q:"Muestra <b>a.nickname, (SELECT COUNT(*) FROM assassins WHERE assassins.mentor_id = a.id) AS alumnos</b> de assassins a. Tipea:",r:"SELECT a.nickname, (SELECT COUNT(*) FROM assassins WHERE assassins.mentor_id = a.id) AS alumnos FROM assassins a",h:"Correlacionada mentor",n:3},
  {q:"Muestra * de players donde <b>EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id AND matches.score > 100)</b>. Tipea:",r:"SELECT * FROM players WHERE EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id AND matches.score > 100)",h:"EXISTS + AND",n:3},
  {q:"Muestra * de players donde <b>level > (SELECT AVG(level) FROM players)</b> ORDER BY <b>level DESC</b>. Tipea:",r:"SELECT * FROM players WHERE level > (SELECT AVG(level) FROM players) ORDER BY level DESC",h:"Subquery + ORDER",n:3},
  {q:"Muestra <b>guild_id, AVG(level) AS prom</b> de players GROUP BY <b>guild_id</b> HAVING <b>AVG(level) > (SELECT AVG(level) FROM players)</b>. Tipea:",r:"SELECT guild_id, AVG(level) AS prom FROM players GROUP BY guild_id HAVING AVG(level) > (SELECT AVG(level) FROM players)",h:"HAVING + subquery",n:3},
  {q:"Muestra * FROM <b>(SELECT * FROM players WHERE level > 10) AS pros</b>. Tipea:",r:"SELECT * FROM (SELECT * FROM players WHERE level > 10) AS pros",h:"Subquery en FROM",n:3},
  {q:"Muestra * FROM <b>(SELECT nickname, level FROM assassins WHERE level > 15) AS pros</b> ORDER BY <b>level DESC</b>. Tipea:",r:"SELECT * FROM (SELECT nickname, level FROM assassins WHERE level > 15) AS pros ORDER BY level DESC",h:"Subquery en FROM",n:3},
  {q:"Muestra <b>AVG(total) AS prom</b> FROM <b>(SELECT guild_id, COUNT(*) AS total FROM players GROUP BY guild_id) AS conteo</b>. Tipea:",r:"SELECT AVG(total) AS prom FROM (SELECT guild_id, COUNT(*) AS total FROM players GROUP BY guild_id) AS conteo",h:"Subquery en FROM",n:3},
  {q:"Muestra * de players donde <b>created_at > (SELECT MIN(created_at) FROM players)</b>. Tipea:",r:"SELECT * FROM players WHERE created_at > (SELECT MIN(created_at) FROM players)",h:"Subquery fecha",n:3},
  {q:"Muestra * de matches donde <b>fecha = (SELECT MAX(fecha) FROM matches)</b>. Tipea:",r:"SELECT * FROM matches WHERE fecha = (SELECT MAX(fecha) FROM matches)",h:"Subquery fecha",n:3},
  {q:"Muestra <b>nickname, level - (SELECT AVG(level) FROM players) AS diferencia</b> de players. Tipea:",r:"SELECT nickname, level - (SELECT AVG(level) FROM players) AS diferencia FROM players",h:"Subquery resta",n:3},
  {q:"BOSS: Muestra <b>nickname, level</b> de players donde <b>level > (SELECT AVG(level) FROM players)</b> y <b>EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id AND matches.score > 100)</b> ORDER BY <b>level DESC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT nickname, level FROM players WHERE level > (SELECT AVG(level) FROM players) AND EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id AND matches.score > 100) ORDER BY level DESC LIMIT 5",h:"BOSS SUBQUERY",n:3}
],
cte: [
  {q:"TEORÍA 1/10 - Tablas: players(id, nickname, level, guild_id, referido_id, created_at), assassins(id, nickname, level, mentor_id, guild_id), warriors(id, nickname, level, power, guild_id), guilds(id, name), matches(id, player_id, score, fecha), champions(id, nickname, level), gods(id, nickname, level). ¿Qué hace WITH pros AS (...)?",r:"Crea una tabla temporal con nombre para usarla abajo",h:"WITH crea temporal"},
  {q:"TEORÍA 2/10 - ¿Cómo es la estructura de un CTE?",r:"WITH nombre AS (SELECT ...) SELECT * FROM nombre",h:"WITH - AS - SELECT"},
  {q:"TEORÍA 3/10 - ¿CTE o subquery en FROM?",r:"Lo mismo, pero el CTE se lee de arriba para abajo",h:"CTE se lee mejor"},
  {q:"TEORÍA 4/10 - ¿Puedes hacer 2 CTEs?",r:"Sí, separados con coma: WITH a AS (...), b AS (...)",h:"2 CTEs con coma"},
  {q:"TEORÍA 5/10 - ¿El segundo CTE puede usar el primero?",r:"Sí, b puede consultar a a",h:"CTE usa CTE"},
  {q:"TEORÍA 6/10 - ¿Cuál está CORRECTA?",r:"WITH pros AS (SELECT * FROM players WHERE level > 15) SELECT * FROM pros;",h:"CTE completo"},
  {q:"TEORÍA 7/10 - ¿Cuál está INCORRECTA?",r:"WITH pros (SELECT * FROM players) SELECT * FROM pros;",h:"Falta AS"},
  {q:"TEORÍA 8/10 - ¿Cuál está CORRECTA con 2 CTEs?",r:"WITH a AS (SELECT * FROM players WHERE level > 10), b AS (SELECT * FROM a WHERE guild_id = 1) SELECT * FROM b;",h:"2 CTEs"},
  {q:"TEORÍA 9/10 - ¿Cuál está CORRECTA filtrando el CTE?",r:"WITH conteo AS (SELECT guild_id, COUNT(*) AS total FROM players GROUP BY guild_id) SELECT * FROM conteo WHERE total > 2;",h:"Filtrar total"},
  {q:"TEORÍA 10/10 - ¿Cuál está INCORRECTA?",r:"SELECT * FROM pros WITH pros AS (SELECT * FROM players);",h:"WITH va primero"},
  {q:"CTE <b>pros</b> con * de players donde <b>level > 15</b>, luego muestra * de pros. Tipea:",r:"WITH pros AS (SELECT * FROM players WHERE level > 15) SELECT * FROM pros",h:"CTE",n:1},
  {q:"CTE <b>pros</b> con * de assassins donde <b>level > 15</b>, luego muestra * de pros. Tipea:",r:"WITH pros AS (SELECT * FROM assassins WHERE level > 15) SELECT * FROM pros",h:"CTE assassins",n:1},
  {q:"CTE <b>fuertes</b> con * de warriors donde <b>power > 80</b>, luego muestra * de fuertes. Tipea:",r:"WITH fuertes AS (SELECT * FROM warriors WHERE power > 80) SELECT * FROM fuertes",h:"CTE warriors",n:1},
  {q:"CTE <b>novatos</b> con * de players donde <b>level < 15</b>, luego muestra * de novatos. Tipea:",r:"WITH novatos AS (SELECT * FROM players WHERE level < 15) SELECT * FROM novatos",h:"CTE novatos",n:1},
  {q:"CTE <b>sin_gremio</b> con * de players donde <b>guild_id IS NULL</b>, luego muestra <b>nickname, level</b> de sin_gremio ORDER BY <b>level DESC</b>. Tipea:",r:"WITH sin_gremio AS (SELECT * FROM players WHERE guild_id IS NULL) SELECT nickname, level FROM sin_gremio ORDER BY level DESC",h:"CTE sin gremio",n:1},
  {q:"CTE <b>pros</b> con <b>nickname, level</b> de players donde <b>level > 15</b>, luego muestra * de pros ORDER BY <b>level DESC</b>. Tipea:",r:"WITH pros AS (SELECT nickname, level FROM players WHERE level > 15) SELECT * FROM pros ORDER BY level DESC",h:"CTE + ORDER",n:2},
  {q:"CTE <b>pros</b> con * de players donde <b>level > 15</b>, luego muestra <b>COUNT(*) AS total</b> de pros. Tipea:",r:"WITH pros AS (SELECT * FROM players WHERE level > 15) SELECT COUNT(*) AS total FROM pros",h:"CTE + COUNT",n:2},
  {q:"CTE <b>pros</b> con <b>nickname, level</b> de assassins donde <b>mentor_id IS NOT NULL</b>, luego muestra <b>AVG(level) AS prom</b> de pros. Tipea:",r:"WITH pros AS (SELECT nickname, level FROM assassins WHERE mentor_id IS NOT NULL) SELECT AVG(level) AS prom FROM pros",h:"CTE + AVG",n:2},
  {q:"CTE <b>conteo</b> con <b>guild_id, COUNT(*) AS total</b> de players GROUP BY <b>guild_id</b>, luego muestra * de conteo donde <b>total > 2</b>. Tipea:",r:"WITH conteo AS (SELECT guild_id, COUNT(*) AS total FROM players GROUP BY guild_id) SELECT * FROM conteo WHERE total > 2",h:"CTE + GROUP BY",n:2},
  {q:"CTE <b>conteo</b> con <b>guild_id, COUNT(*) AS total</b> de assassins GROUP BY <b>guild_id</b>, luego muestra * de conteo ORDER BY <b>total DESC</b>. Tipea:",r:"WITH conteo AS (SELECT guild_id, COUNT(*) AS total FROM assassins GROUP BY guild_id) SELECT * FROM conteo ORDER BY total DESC",h:"CTE + ORDER",n:2},
  {q:"CTE <b>conteo</b> con <b>guild_id, COUNT(*) AS total</b> de warriors GROUP BY <b>guild_id</b>, luego muestra * de conteo donde <b>total >= 2</b>. Tipea:",r:"WITH conteo AS (SELECT guild_id, COUNT(*) AS total FROM warriors GROUP BY guild_id) SELECT * FROM conteo WHERE total >= 2",h:"CTE conteo",n:2},
  {q:"CTE <b>resumen</b> con <b>player_id, SUM(score) AS total</b> de matches GROUP BY <b>player_id</b>, luego muestra * de resumen ORDER BY <b>total DESC</b> LIMIT <b>5</b>. Tipea:",r:"WITH resumen AS (SELECT player_id, SUM(score) AS total FROM matches GROUP BY player_id) SELECT * FROM resumen ORDER BY total DESC LIMIT 5",h:"CTE matches",n:2},
  {q:"CTE <b>resumen</b> con <b>player_id, AVG(score) AS prom</b> de matches GROUP BY <b>player_id</b>, luego muestra * de resumen donde <b>prom > 100</b>. Tipea:",r:"WITH resumen AS (SELECT player_id, AVG(score) AS prom FROM matches GROUP BY player_id) SELECT * FROM resumen WHERE prom > 100",h:"CTE prom",n:2},
  {q:"CTE <b>resumen</b> con <b>guild_id, AVG(level) AS prom</b> de players GROUP BY <b>guild_id</b>, luego muestra * de resumen donde <b>prom > 10</b> ORDER BY <b>prom DESC</b>. Tipea:",r:"WITH resumen AS (SELECT guild_id, AVG(level) AS prom FROM players GROUP BY guild_id) SELECT * FROM resumen WHERE prom > 10 ORDER BY prom DESC",h:"CTE prom gremio",n:2},
  {q:"CTE <b>mejores</b> con <b>player_id, MAX(score) AS mejor</b> de matches GROUP BY <b>player_id</b>, luego muestra * de mejores ORDER BY <b>mejor DESC</b> LIMIT <b>3</b>. Tipea:",r:"WITH mejores AS (SELECT player_id, MAX(score) AS mejor FROM matches GROUP BY player_id) SELECT * FROM mejores ORDER BY mejor DESC LIMIT 3",h:"CTE mejor score",n:2},
  {q:"CTE <b>pros</b> con * de warriors donde <b>power > 80 AND level > 10</b>, luego muestra <b>nickname, power</b> de pros ORDER BY <b>power DESC</b>. Tipea:",r:"WITH pros AS (SELECT * FROM warriors WHERE power > 80 AND level > 10) SELECT nickname, power FROM pros ORDER BY power DESC",h:"CTE + AND",n:2},
  {q:"CTE <b>conteo</b> con <b>mentor_id, COUNT(*) AS alumnos</b> de assassins donde <b>mentor_id IS NOT NULL</b> GROUP BY <b>mentor_id</b>, luego muestra * de conteo donde <b>alumnos > 1</b>. Tipea:",r:"WITH conteo AS (SELECT mentor_id, COUNT(*) AS alumnos FROM assassins WHERE mentor_id IS NOT NULL GROUP BY mentor_id) SELECT * FROM conteo WHERE alumnos > 1",h:"CTE alumnos",n:2},
  {q:"CTE <b>pros</b> con * de players donde <b>level > (SELECT AVG(level) FROM players)</b>, luego muestra <b>COUNT(*) AS total</b> de pros. Tipea:",r:"WITH pros AS (SELECT * FROM players WHERE level > (SELECT AVG(level) FROM players)) SELECT COUNT(*) AS total FROM pros",h:"CTE + subquery",n:3},
  {q:"CTE <b>activos</b> con * de players donde EXISTS <b>(SELECT 1 FROM matches WHERE matches.player_id = players.id)</b>, luego muestra * de activos ORDER BY <b>level DESC</b>. Tipea:",r:"WITH activos AS (SELECT * FROM players WHERE EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id)) SELECT * FROM activos ORDER BY level DESC",h:"CTE + EXISTS",n:3},
  {q:"CTE <b>inactivos</b> con * de players donde NOT EXISTS <b>(SELECT 1 FROM matches WHERE matches.player_id = players.id)</b>, luego muestra <b>COUNT(*) AS total</b> de inactivos. Tipea:",r:"WITH inactivos AS (SELECT * FROM players WHERE NOT EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id)) SELECT COUNT(*) AS total FROM inactivos",h:"CTE + NOT EXISTS",n:3},
  {q:"CTE <b>limpios</b> con <b>LOWER(TRIM(nickname)) AS nombre, level</b> de players donde <b>nickname IS NOT NULL</b>, luego muestra * de limpios donde <b>level > 10</b>. Tipea:",r:"WITH limpios AS (SELECT LOWER(TRIM(nickname)) AS nombre, level FROM players WHERE nickname IS NOT NULL) SELECT * FROM limpios WHERE level > 10",h:"CTE limpio",n:3},
  {q:"CTE <b>con_gremio</b> con <b>players.nickname, guilds.name AS gremio</b> INNER JOIN pegando <b>players.guild_id = guilds.id</b>, luego muestra * de con_gremio donde <b>gremio IS NOT NULL</b>. Tipea:",r:"WITH con_gremio AS (SELECT players.nickname, guilds.name AS gremio FROM players INNER JOIN guilds ON players.guild_id = guilds.id) SELECT * FROM con_gremio WHERE gremio IS NOT NULL",h:"CTE + JOIN",n:3},
  {q:"CTE <b>con_mentor</b> con <b>a.nickname AS assassin, b.nickname AS mentor</b> assassins a LEFT JOIN assassins b pegando <b>a.mentor_id = b.id</b>, luego muestra * de con_mentor donde <b>mentor IS NULL</b>. Tipea:",r:"WITH con_mentor AS (SELECT a.nickname AS assassin, b.nickname AS mentor FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id) SELECT * FROM con_mentor WHERE mentor IS NULL",h:"CTE + AUTOJOIN",n:3},
  {q:"CTE <b>todos</b> con <b>nickname, level</b> de gods UNION ALL <b>nickname, level</b> de champions, luego muestra * de todos ORDER BY <b>level DESC</b>. Tipea:",r:"WITH todos AS (SELECT nickname, level FROM gods UNION ALL SELECT nickname, level FROM champions) SELECT * FROM todos ORDER BY level DESC",h:"CTE + UNION",n:3},
  {q:"CTE <b>todos</b> con <b>nickname AS nombre, 'PLAYER' AS tipo</b> de players UNION ALL <b>nickname AS nombre, 'WARRIOR' AS tipo</b> de warriors, luego muestra * de todos donde <b>tipo = 'WARRIOR'</b>. Tipea:",r:"WITH todos AS (SELECT nickname AS nombre, 'PLAYER' AS tipo FROM players UNION ALL SELECT nickname AS nombre, 'WARRIOR' AS tipo FROM warriors) SELECT * FROM todos WHERE tipo = 'WARRIOR'",h:"CTE + UNION tipo",n:3},
  {q:"CTE <b>a</b> con * de players donde <b>level > 10</b>, CTE <b>b</b> con * de a donde <b>guild_id = 1</b>, luego muestra * de b. Tipea:",r:"WITH a AS (SELECT * FROM players WHERE level > 10), b AS (SELECT * FROM a WHERE guild_id = 1) SELECT * FROM b",h:"2 CTEs",n:3},
  {q:"CTE <b>pros</b> con * de players donde <b>level > 15</b>, CTE <b>conteo</b> con <b>guild_id, COUNT(*) AS total</b> de pros GROUP BY <b>guild_id</b>, luego muestra * de conteo ORDER BY <b>total DESC</b>. Tipea:",r:"WITH pros AS (SELECT * FROM players WHERE level > 15), conteo AS (SELECT guild_id, COUNT(*) AS total FROM pros GROUP BY guild_id) SELECT * FROM conteo ORDER BY total DESC",h:"2 CTEs conteo",n:3},
  {q:"CTE <b>dias</b> con <b>nickname, CAST(julianday('now') - julianday(created_at) AS INTEGER) AS dias</b> de players, luego muestra * de dias donde <b>dias > 30</b> ORDER BY <b>dias DESC</b>. Tipea:",r:"WITH dias AS (SELECT nickname, CAST(julianday('now') - julianday(created_at) AS INTEGER) AS dias FROM players) SELECT * FROM dias WHERE dias > 30 ORDER BY dias DESC",h:"CTE + JULIANDAY",n:3},
  {q:"CTE <b>rangos</b> con <b>nickname, CASE WHEN level > 15 THEN 'PRO' ELSE 'NOVATO' END AS rango</b> de players, luego muestra <b>rango, COUNT(*) AS total</b> de rangos GROUP BY <b>rango</b>. Tipea:",r:"WITH rangos AS (SELECT nickname, CASE WHEN level > 15 THEN 'PRO' ELSE 'NOVATO' END AS rango FROM players) SELECT rango, COUNT(*) AS total FROM rangos GROUP BY rango",h:"CTE + CASE",n:3},
  {q:"CTE <b>prom</b> con <b>AVG(level) AS promedio</b> de players, luego muestra * de players donde <b>level > (SELECT promedio FROM prom)</b>. Tipea:",r:"WITH prom AS (SELECT AVG(level) AS promedio FROM players) SELECT * FROM players WHERE level > (SELECT promedio FROM prom)",h:"CTE promedio",n:3},
  {q:"CTE <b>top</b> con * de champions ORDER BY <b>level DESC</b> LIMIT <b>5</b>, luego muestra <b>AVG(level) AS prom</b> de top. Tipea:",r:"WITH top AS (SELECT * FROM champions ORDER BY level DESC LIMIT 5) SELECT AVG(level) AS prom FROM top",h:"CTE top 5",n:3},
  {q:"CTE <b>base</b> con <b>nickname, level, guild_id</b> de players, CTE <b>filtrados</b> con * de base donde <b>level > 10 AND guild_id IS NOT NULL</b>, luego muestra <b>COUNT(*) AS total</b> de filtrados. Tipea:",r:"WITH base AS (SELECT nickname, level, guild_id FROM players), filtrados AS (SELECT * FROM base WHERE level > 10 AND guild_id IS NOT NULL) SELECT COUNT(*) AS total FROM filtrados",h:"2 CTEs filtro",n:3},
  {q:"CTE <b>todos</b> con <b>nickname</b> de players UNION <b>nickname</b> de warriors UNION <b>nickname</b> de assassins, luego muestra <b>COUNT(*) AS total</b> de todos. Tipea:",r:"WITH todos AS (SELECT nickname FROM players UNION SELECT nickname FROM warriors UNION SELECT nickname FROM assassins) SELECT COUNT(*) AS total FROM todos",h:"CTE triple UNION",n:3},
  {q:"CTE <b>gremios</b> con <b>guilds.name AS gremio, COUNT(players.id) AS miembros</b> LEFT JOIN pegando <b>players.guild_id = guilds.id</b> GROUP BY <b>guilds.name</b>, luego muestra * de gremios donde <b>miembros = 0</b>. Tipea:",r:"WITH gremios AS (SELECT guilds.name AS gremio, COUNT(players.id) AS miembros FROM guilds LEFT JOIN players ON players.guild_id = guilds.id GROUP BY guilds.name) SELECT * FROM gremios WHERE miembros = 0",h:"CTE gremios vacíos",n:3},
  {q:"CTE <b>pros</b> con * de gods donde <b>level > (SELECT MAX(level) FROM champions)</b>, luego muestra * de pros ORDER BY <b>level DESC</b>. Tipea:",r:"WITH pros AS (SELECT * FROM gods WHERE level > (SELECT MAX(level) FROM champions)) SELECT * FROM pros ORDER BY level DESC",h:"CTE gods",n:3},
  {q:"CTE <b>resumen</b> con <b>players.nickname, SUM(matches.score) AS total</b> INNER JOIN pegando <b>matches.player_id = players.id</b> GROUP BY <b>players.nickname</b>, luego muestra * de resumen ORDER BY <b>total DESC</b> LIMIT <b>5</b>. Tipea:",r:"WITH resumen AS (SELECT players.nickname, SUM(matches.score) AS total FROM players INNER JOIN matches ON matches.player_id = players.id GROUP BY players.nickname) SELECT * FROM resumen ORDER BY total DESC LIMIT 5",h:"CTE JOIN matches",n:3},
  {q:"CTE <b>limpios</b> con <b>TRIM(nickname) AS nombre, level</b> de players donde <b>TRIM(nickname) <> ''</b>, CTE <b>pros</b> con * de limpios donde <b>level > 15</b>, luego muestra * de pros ORDER BY <b>level DESC</b>. Tipea:",r:"WITH limpios AS (SELECT TRIM(nickname) AS nombre, level FROM players WHERE TRIM(nickname) <> ''), pros AS (SELECT * FROM limpios WHERE level > 15) SELECT * FROM pros ORDER BY level DESC",h:"2 CTEs limpieza",n:3},
  {q:"BOSS: CTE <b>resumen</b> con <b>players.nickname, guilds.name AS gremio, SUM(matches.score) AS total</b> INNER JOIN guilds pegando <b>players.guild_id = guilds.id</b> INNER JOIN matches pegando <b>matches.player_id = players.id</b> GROUP BY <b>players.nickname, guilds.name</b>, luego muestra * de resumen donde <b>total > 100</b> ORDER BY <b>total DESC</b> LIMIT <b>5</b>. Tipea:",r:"WITH resumen AS (SELECT players.nickname, guilds.name AS gremio, SUM(matches.score) AS total FROM players INNER JOIN guilds ON players.guild_id = guilds.id INNER JOIN matches ON matches.player_id = players.id GROUP BY players.nickname, guilds.name) SELECT * FROM resumen WHERE total > 100 ORDER BY total DESC LIMIT 5",h:"BOSS CTE",n:3}
],
window: [
  {q:"TEORÍA 1/10 - Tablas: players(id, nickname, level, guild_id, referido_id, created_at), assassins(id, nickname, level, mentor_id, guild_id), warriors(id, nickname, level, power, guild_id), guilds(id, name), matches(id, player_id, score, fecha), champions(id, nickname, level), gods(id, nickname, level). ¿Qué hace ROW_NUMBER() OVER (ORDER BY level DESC)?",r:"Numera las filas 1, 2, 3 según el orden",h:"ROW_NUMBER numera"},
  {q:"TEORÍA 2/10 - ¿Qué hace PARTITION BY guild_id?",r:"Reinicia la numeración en cada gremio",h:"PARTITION BY reinicia"},
  {q:"TEORÍA 3/10 - ¿ROWS contra RANGE en el frame?",r:"ROWS cuenta filas físicas, RANGE cuenta por valor y junta empates",h:"ROWS filas, RANGE valor"},
  {q:"TEORÍA 4/10 - ¿RANK contra DENSE_RANK?",r:"RANK salta números si hay empate, DENSE_RANK no salta",h:"RANK salta"},
  {q:"TEORÍA 5/10 - ¿Qué hace NTILE(4)?",r:"Parte las filas en 4 grupos parejos, cuartiles",h:"NTILE parte en grupos"},
  {q:"TEORÍA 6/10 - ¿Cuál está CORRECTA?",r:"SELECT nickname, ROW_NUMBER() OVER (ORDER BY level DESC) AS rn FROM players;",h:"ROW_NUMBER + OVER"},
  {q:"TEORÍA 7/10 - ¿Cuál está INCORRECTA?",r:"SELECT nickname, ROW_NUMBER() OVER ORDER BY level DESC AS rn FROM players;",h:"Faltan paréntesis en OVER"},
  {q:"TEORÍA 8/10 - ¿Cuál está CORRECTA con PARTITION BY?",r:"SELECT nickname, ROW_NUMBER() OVER (PARTITION BY guild_id ORDER BY level DESC) AS rn FROM players;",h:"PARTITION BY"},
  {q:"TEORÍA 9/10 - ¿Cuál está CORRECTA top 1 por gremio?",r:"WITH ranked AS (SELECT nickname, guild_id, ROW_NUMBER() OVER (PARTITION BY guild_id ORDER BY level DESC) AS rn FROM players) SELECT * FROM ranked WHERE rn = 1;",h:"Top 1 por gremio"},
  {q:"TEORÍA 10/10 - ¿Cuál está INCORRECTA?",r:"SELECT nickname, ROW_NUMBER() OVER (ORDER BY level DESC) AS rn FROM players WHERE rn = 1;",h:"rn no se filtra en el mismo WHERE"},
  {q:"Muestra <b>nickname, ROW_NUMBER() OVER (ORDER BY level DESC) AS rn</b> de players. Tipea:",r:"SELECT nickname, ROW_NUMBER() OVER (ORDER BY level DESC) AS rn FROM players",h:"ROW_NUMBER",n:1},
  {q:"Muestra <b>nickname, ROW_NUMBER() OVER (ORDER BY power DESC) AS rn</b> de warriors. Tipea:",r:"SELECT nickname, ROW_NUMBER() OVER (ORDER BY power DESC) AS rn FROM warriors",h:"ROW_NUMBER power",n:1},
  {q:"Muestra <b>nickname, RANK() OVER (ORDER BY level DESC) AS puesto</b> de champions. Tipea:",r:"SELECT nickname, RANK() OVER (ORDER BY level DESC) AS puesto FROM champions",h:"RANK",n:1},
  {q:"Muestra <b>nickname, RANK() OVER (ORDER BY level DESC) AS puesto</b> de gods. Tipea:",r:"SELECT nickname, RANK() OVER (ORDER BY level DESC) AS puesto FROM gods",h:"RANK gods",n:1},
  {q:"Muestra <b>nickname, DENSE_RANK() OVER (ORDER BY level DESC) AS puesto</b> de players. Tipea:",r:"SELECT nickname, DENSE_RANK() OVER (ORDER BY level DESC) AS puesto FROM players",h:"DENSE_RANK",n:1},
  {q:"Muestra <b>nickname, created_at, ROW_NUMBER() OVER (ORDER BY created_at ASC) AS orden_llegada</b> de players. Tipea:",r:"SELECT nickname, created_at, ROW_NUMBER() OVER (ORDER BY created_at ASC) AS orden_llegada FROM players",h:"ROW_NUMBER fecha",n:1},
  {q:"Muestra <b>nickname, level, NTILE(4) OVER (ORDER BY level DESC) AS cuartil</b> de players. Tipea:",r:"SELECT nickname, level, NTILE(4) OVER (ORDER BY level DESC) AS cuartil FROM players",h:"NTILE cuartiles",n:1},
  {q:"Muestra <b>nickname, guild_id, ROW_NUMBER() OVER (PARTITION BY guild_id ORDER BY level DESC) AS rn</b> de players. Tipea:",r:"SELECT nickname, guild_id, ROW_NUMBER() OVER (PARTITION BY guild_id ORDER BY level DESC) AS rn FROM players",h:"PARTITION BY",n:2},
  {q:"Muestra <b>nickname, guild_id, ROW_NUMBER() OVER (PARTITION BY guild_id ORDER BY power DESC) AS rn</b> de warriors. Tipea:",r:"SELECT nickname, guild_id, ROW_NUMBER() OVER (PARTITION BY guild_id ORDER BY power DESC) AS rn FROM warriors",h:"PARTITION BY power",n:2},
  {q:"Muestra <b>nickname, level, SUM(level) OVER (ORDER BY level DESC) AS acumulado</b> de players. Tipea:",r:"SELECT nickname, level, SUM(level) OVER (ORDER BY level DESC) AS acumulado FROM players",h:"SUM OVER",n:2},
  {q:"Muestra <b>nickname, level, AVG(level) OVER (PARTITION BY guild_id) AS prom_gremio</b> de players. Tipea:",r:"SELECT nickname, level, AVG(level) OVER (PARTITION BY guild_id) AS prom_gremio FROM players",h:"AVG OVER",n:2},
  {q:"Muestra <b>nickname, COUNT(*) OVER (PARTITION BY guild_id) AS miembros</b> de assassins. Tipea:",r:"SELECT nickname, COUNT(*) OVER (PARTITION BY guild_id) AS miembros FROM assassins",h:"COUNT OVER",n:2},
  {q:"Muestra <b>nickname, level, MAX(level) OVER (PARTITION BY guild_id) AS max_gremio</b> de players. Tipea:",r:"SELECT nickname, level, MAX(level) OVER (PARTITION BY guild_id) AS max_gremio FROM players",h:"MAX OVER",n:2},
  {q:"Muestra <b>player_id, COUNT(*) OVER (PARTITION BY player_id) AS partidas</b> de matches. Tipea:",r:"SELECT player_id, COUNT(*) OVER (PARTITION BY player_id) AS partidas FROM matches",h:"COUNT OVER matches",n:2},
  {q:"Muestra <b>nickname, level, RANK() OVER (PARTITION BY guild_id ORDER BY level DESC) AS puesto</b> de warriors. Tipea:",r:"SELECT nickname, level, RANK() OVER (PARTITION BY guild_id ORDER BY level DESC) AS puesto FROM warriors",h:"RANK por gremio",n:2},
  {q:"Muestra <b>nickname, LAG(level) OVER (ORDER BY level DESC) AS anterior</b> de players. Tipea:",r:"SELECT nickname, LAG(level) OVER (ORDER BY level DESC) AS anterior FROM players",h:"LAG",n:2},
  {q:"Muestra <b>nickname, LEAD(level) OVER (ORDER BY level DESC) AS siguiente</b> de players. Tipea:",r:"SELECT nickname, LEAD(level) OVER (ORDER BY level DESC) AS siguiente FROM players",h:"LEAD",n:2},
  {q:"Muestra <b>nickname, power, NTILE(2) OVER (ORDER BY power DESC) AS mitad</b> de warriors. Tipea:",r:"SELECT nickname, power, NTILE(2) OVER (ORDER BY power DESC) AS mitad FROM warriors",h:"NTILE mitades",n:2},
  {q:"CTE <b>ranked</b> con <b>nickname, guild_id, ROW_NUMBER() OVER (PARTITION BY guild_id ORDER BY level DESC) AS rn</b> de players, luego muestra * de ranked donde <b>rn = 1</b>. Tipea:",r:"WITH ranked AS (SELECT nickname, guild_id, ROW_NUMBER() OVER (PARTITION BY guild_id ORDER BY level DESC) AS rn FROM players) SELECT * FROM ranked WHERE rn = 1",h:"Top 1 por gremio",n:3},
  {q:"CTE <b>ranked</b> con <b>nickname, guild_id, level, ROW_NUMBER() OVER (PARTITION BY guild_id ORDER BY level DESC) AS rn</b> de players, luego muestra * de ranked donde <b>rn <= 3</b>. Tipea:",r:"WITH ranked AS (SELECT nickname, guild_id, level, ROW_NUMBER() OVER (PARTITION BY guild_id ORDER BY level DESC) AS rn FROM players) SELECT * FROM ranked WHERE rn <= 3",h:"Top 3 por gremio",n:3},
  {q:"Muestra <b>player_id, score, SUM(score) OVER (PARTITION BY player_id ORDER BY fecha) AS acumulado</b> de matches. Tipea:",r:"SELECT player_id, score, SUM(score) OVER (PARTITION BY player_id ORDER BY fecha) AS acumulado FROM matches",h:"SUM OVER matches",n:3},
  {q:"Muestra <b>nickname, level, level - AVG(level) OVER () AS diferencia</b> de players. Tipea:",r:"SELECT nickname, level, level - AVG(level) OVER () AS diferencia FROM players",h:"Window sin partition",n:3},
  {q:"Muestra <b>player_id, score, LAG(score) OVER (PARTITION BY player_id ORDER BY fecha) AS score_anterior</b> de matches. Tipea:",r:"SELECT player_id, score, LAG(score) OVER (PARTITION BY player_id ORDER BY fecha) AS score_anterior FROM matches",h:"LAG score",n:3},
  {q:"CTE <b>ranked</b> con <b>nickname, level, RANK() OVER (ORDER BY level DESC) AS puesto</b> de champions, luego muestra * de ranked donde <b>puesto <= 3</b>. Tipea:",r:"WITH ranked AS (SELECT nickname, level, RANK() OVER (ORDER BY level DESC) AS puesto FROM champions) SELECT * FROM ranked WHERE puesto <= 3",h:"CTE + RANK",n:3},
  {q:"CTE <b>ranked</b> con <b>player_id, score, ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY score DESC) AS rn</b> de matches, luego muestra * de ranked donde <b>rn = 1</b>. Tipea:",r:"WITH ranked AS (SELECT player_id, score, ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY score DESC) AS rn FROM matches) SELECT * FROM ranked WHERE rn = 1",h:"Mejor partida por jugador",n:3},
  {q:"Muestra <b>players.nickname, guilds.name, ROW_NUMBER() OVER (PARTITION BY players.guild_id ORDER BY players.level DESC) AS rn</b>. INNER JOIN pegando <b>players.guild_id = guilds.id</b>. Tipea:",r:"SELECT players.nickname, guilds.name, ROW_NUMBER() OVER (PARTITION BY players.guild_id ORDER BY players.level DESC) AS rn FROM players INNER JOIN guilds ON players.guild_id = guilds.id",h:"JOIN + window",n:3},
  {q:"CTE <b>ranked</b> con <b>players.nickname, guilds.name AS gremio, ROW_NUMBER() OVER (PARTITION BY players.guild_id ORDER BY players.level DESC) AS rn</b> INNER JOIN pegando <b>players.guild_id = guilds.id</b>, luego muestra * de ranked donde <b>rn = 1</b>. Tipea:",r:"WITH ranked AS (SELECT players.nickname, guilds.name AS gremio, ROW_NUMBER() OVER (PARTITION BY players.guild_id ORDER BY players.level DESC) AS rn FROM players INNER JOIN guilds ON players.guild_id = guilds.id) SELECT * FROM ranked WHERE rn = 1",h:"Top 1 con nombre gremio",n:3},
  {q:"CTE <b>ranked</b> con <b>a.nickname AS assassin, b.nickname AS mentor, ROW_NUMBER() OVER (PARTITION BY a.mentor_id ORDER BY a.level DESC) AS rn</b> assassins a LEFT JOIN assassins b pegando <b>a.mentor_id = b.id</b>, luego muestra * de ranked donde <b>rn = 1</b>. Tipea:",r:"WITH ranked AS (SELECT a.nickname AS assassin, b.nickname AS mentor, ROW_NUMBER() OVER (PARTITION BY a.mentor_id ORDER BY a.level DESC) AS rn FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id) SELECT * FROM ranked WHERE rn = 1",h:"AUTOJOIN + window",n:3},
  {q:"CTE <b>todos</b> con <b>nickname, level, ROW_NUMBER() OVER (ORDER BY level DESC) AS rn</b> FROM <b>(SELECT nickname, level FROM gods UNION ALL SELECT nickname, level FROM champions) AS u</b>, luego muestra * de todos donde <b>rn <= 5</b>. Tipea:",r:"WITH todos AS (SELECT nickname, level, ROW_NUMBER() OVER (ORDER BY level DESC) AS rn FROM (SELECT nickname, level FROM gods UNION ALL SELECT nickname, level FROM champions) AS u) SELECT * FROM todos WHERE rn <= 5",h:"UNION + window",n:3},
  {q:"CTE <b>ranked</b> con <b>nickname, guild_id, power, DENSE_RANK() OVER (PARTITION BY guild_id ORDER BY power DESC) AS puesto</b> de warriors, luego muestra * de ranked donde <b>puesto = 1</b>. Tipea:",r:"WITH ranked AS (SELECT nickname, guild_id, power, DENSE_RANK() OVER (PARTITION BY guild_id ORDER BY power DESC) AS puesto FROM warriors) SELECT * FROM ranked WHERE puesto = 1",h:"DENSE_RANK top",n:3},
  {q:"CTE <b>con_prom</b> con <b>nickname, level, AVG(level) OVER (PARTITION BY guild_id) AS prom_gremio</b> de players, luego muestra * de con_prom donde <b>level > prom_gremio</b>. Tipea:",r:"WITH con_prom AS (SELECT nickname, level, AVG(level) OVER (PARTITION BY guild_id) AS prom_gremio FROM players) SELECT * FROM con_prom WHERE level > prom_gremio",h:"Arriba del promedio gremio",n:3},
  {q:"Muestra <b>nickname, guild_id, NTILE(2) OVER (PARTITION BY guild_id ORDER BY level DESC) AS mitad</b> de players. Tipea:",r:"SELECT nickname, guild_id, NTILE(2) OVER (PARTITION BY guild_id ORDER BY level DESC) AS mitad FROM players",h:"NTILE por gremio",n:3},
  {q:"CTE <b>grupos</b> con <b>nickname, level, NTILE(4) OVER (ORDER BY level DESC) AS cuartil</b> de champions, luego muestra * de grupos donde <b>cuartil = 1</b>. Tipea:",r:"WITH grupos AS (SELECT nickname, level, NTILE(4) OVER (ORDER BY level DESC) AS cuartil FROM champions) SELECT * FROM grupos WHERE cuartil = 1",h:"Top cuartil",n:3},
  {q:"Muestra <b>player_id, fecha, score, AVG(score) OVER (PARTITION BY player_id ORDER BY fecha ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS prom_movil</b> de matches. Tipea:",r:"SELECT player_id, fecha, score, AVG(score) OVER (PARTITION BY player_id ORDER BY fecha ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS prom_movil FROM matches",h:"ROWS promedio móvil",n:3},
  {q:"Muestra <b>player_id, fecha, score, SUM(score) OVER (PARTITION BY player_id ORDER BY fecha ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS ultimas_3</b> de matches. Tipea:",r:"SELECT player_id, fecha, score, SUM(score) OVER (PARTITION BY player_id ORDER BY fecha ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS ultimas_3 FROM matches",h:"ROWS últimas 3",n:3},
  {q:"Muestra <b>player_id, fecha, score, SUM(score) OVER (PARTITION BY player_id ORDER BY fecha ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS acumulado</b> de matches. Tipea:",r:"SELECT player_id, fecha, score, SUM(score) OVER (PARTITION BY player_id ORDER BY fecha ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS acumulado FROM matches",h:"ROWS acumulado explícito",n:3},
  {q:"Muestra <b>nickname, level, SUM(level) OVER (ORDER BY level DESC RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS acumulado</b> de players. Tipea:",r:"SELECT nickname, level, SUM(level) OVER (ORDER BY level DESC RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS acumulado FROM players",h:"RANGE junta empates",n:3},
  {q:"Muestra <b>player_id, fecha, score, AVG(score) OVER (PARTITION BY player_id ORDER BY fecha ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING) AS prom_vecinos</b> de matches. Tipea:",r:"SELECT player_id, fecha, score, AVG(score) OVER (PARTITION BY player_id ORDER BY fecha ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING) AS prom_vecinos FROM matches",h:"ROWS ventana centrada",n:3},
  {q:"Muestra <b>nickname, guild_id, level, FIRST_VALUE(level) OVER (PARTITION BY guild_id ORDER BY level DESC) AS mejor_gremio</b> de players. Tipea:",r:"SELECT nickname, guild_id, level, FIRST_VALUE(level) OVER (PARTITION BY guild_id ORDER BY level DESC) AS mejor_gremio FROM players",h:"FIRST_VALUE mejor del gremio",n:3},
  {q:"BOSS: CTE <b>ranked</b> con <b>players.nickname, guilds.name AS gremio, players.level, ROW_NUMBER() OVER (PARTITION BY players.guild_id ORDER BY players.level DESC) AS rn</b> INNER JOIN pegando <b>players.guild_id = guilds.id</b> donde <b>players.level > 10</b>, luego muestra <b>nickname, gremio, level</b> de ranked donde <b>rn = 1</b> ORDER BY <b>level DESC</b>. Tipea:",r:"WITH ranked AS (SELECT players.nickname, guilds.name AS gremio, players.level, ROW_NUMBER() OVER (PARTITION BY players.guild_id ORDER BY players.level DESC) AS rn FROM players INNER JOIN guilds ON players.guild_id = guilds.id WHERE players.level > 10) SELECT nickname, gremio, level FROM ranked WHERE rn = 1 ORDER BY level DESC",h:"BOSS WINDOW",n:3}
],
insert: [
  {q:"TEORÍA 1/10 - Tablas: players(id, nickname, level, guild_id, referido_id, created_at), warriors(id, nickname, level, power, guild_id), assassins(id, nickname, level, mentor_id, guild_id), champions(id, nickname, level), gods(id, nickname, level), guilds(id, name), matches(id, player_id, score, fecha). ¿Qué hace INSERT?",r:"Mete un dato nuevo",h:"INSERT mete"},
  {q:"TEORÍA 2/10 - ¿Cómo es la estructura de INSERT?",r:"INSERT INTO tabla (columnas) VALUES (valores)",h:"INSERT INTO - VALUES"},
  {q:"TEORÍA 3/10 - ¿Las columnas y valores tienen que coincidir?",r:"Sí, mismo número y mismo orden",h:"Mismo número"},
  {q:"TEORÍA 4/10 - ¿Texto, números y NULL en VALUES?",r:"Texto con comillas simples, números y NULL sin comillas",h:"'Nuevo', 1, NULL"},
  {q:"TEORÍA 5/10 - ¿Cómo metes varios de golpe?",r:"VALUES ('Uno', 1), ('Dos', 2)",h:"Varios VALUES"},
  {q:{sqlite:"TEORÍA 6/10 - ¿Cuál está CORRECTA?",
      postgres:"TEORÍA 6/10 - Si no metes el id en el INSERT, ¿qué pasa en Postgres?"},
   r:{sqlite:"INSERT INTO players (nickname, level) VALUES ('Nuevo', 1);",
      postgres:"Se llena solo si la columna es IDENTITY, si no truena"},
   h:{sqlite:"2 columnas 2 valores", postgres:"IDENTITY llena el id"}},
  {q:"TEORÍA 7/10 - ¿Cuál está INCORRECTA?",r:"INSERT INTO players (nickname, level) VALUES ('Nuevo');",h:"Falta un valor"},
  {q:"TEORÍA 8/10 - ¿Cuál está CORRECTA copiando con SELECT?",r:"INSERT INTO champions (nickname, level) SELECT nickname, level FROM players WHERE level > 15;",h:"INSERT SELECT"},
  {q:{sqlite:"TEORÍA 9/10 - ¿Cuál está INCORRECTA?",
      postgres:"TEORÍA 9/10 - ¿Para qué sirve RETURNING id al final del INSERT?"},
   r:{sqlite:"INSERT players (nickname, level) VALUES ('Nuevo', 1);",
      postgres:"Te devuelve el id que se acaba de crear, sin hacer otro SELECT"},
   h:{sqlite:"Falta INTO", postgres:"RETURNING devuelve el id"}},
  {q:{sqlite:"TEORÍA 10/10 - ¿Cuál está INCORRECTA?",
      postgres:"TEORÍA 10/10 - ¿Qué hace ON CONFLICT (id) DO NOTHING?"},
   r:{sqlite:"INSERT INTO players (nickname, level) VALUE ('Nuevo', 1);",
      postgres:"Si ese id ya existe, no mete nada y no truena"},
   h:{sqlite:"Es VALUES con S", postgres:"DO NOTHING no truena"}},
  {q:"Mete player con <b>nickname 'Nuevo', level 1</b>. Tipea:",r:"INSERT INTO players (nickname, level) VALUES ('Nuevo', 1)",h:"INSERT players",n:1},
  {q:"Mete warrior con <b>nickname 'Boss', power 999</b>. Tipea:",r:"INSERT INTO warriors (nickname, power) VALUES ('Boss', 999)",h:"INSERT warriors",n:1},
  {q:"Mete assassin con <b>nickname 'Sombra', level 1</b>. Tipea:",r:"INSERT INTO assassins (nickname, level) VALUES ('Sombra', 1)",h:"INSERT assassins",n:1},
  {q:"Mete champion con <b>nickname 'Campeon', level 20</b>. Tipea:",r:"INSERT INTO champions (nickname, level) VALUES ('Campeon', 20)",h:"INSERT champions",n:1},
  {q:"Mete god con <b>nickname 'Zeus', level 99</b>. Tipea:",r:"INSERT INTO gods (nickname, level) VALUES ('Zeus', 99)",h:"INSERT gods",n:1},
  {q:"Mete guild con <b>name 'Dragon'</b>. Tipea:",r:"INSERT INTO guilds (name) VALUES ('Dragon')",h:"INSERT guilds",n:1},
  {q:"Mete guild con <b>name 'Nova'</b>. Tipea:",r:"INSERT INTO guilds (name) VALUES ('Nova')",h:"INSERT guilds",n:1},
  {q:"Mete match con <b>player_id 1, score 100</b>. Tipea:",r:"INSERT INTO matches (player_id, score) VALUES (1, 100)",h:"INSERT matches",n:1},
  {q:"Mete player con <b>nickname 'Pro', level 20</b>. Tipea:",r:"INSERT INTO players (nickname, level) VALUES ('Pro', 20)",h:"INSERT players",n:1},
  {q:"Mete warrior con <b>nickname 'Fuerte', power 100</b>. Tipea:",r:"INSERT INTO warriors (nickname, power) VALUES ('Fuerte', 100)",h:"INSERT warriors",n:1},
  {q:"Mete assassin con <b>nickname 'Silencioso', level 15</b>. Tipea:",r:"INSERT INTO assassins (nickname, level) VALUES ('Silencioso', 15)",h:"INSERT assassins",n:1},
  {q:"Mete player con <b>nickname 'Limpio', level 5, guild_id 1</b>. Tipea:",r:"INSERT INTO players (nickname, level, guild_id) VALUES ('Limpio', 5, 1)",h:"3 columnas",n:2},
  {q:"Mete player con <b>nickname 'Referido', level 1, referido_id 1</b>. Tipea:",r:"INSERT INTO players (nickname, level, referido_id) VALUES ('Referido', 1, 1)",h:"Con referido",n:2},
  {q:"Mete warrior con <b>nickname 'Tanque', level 10, power 80, guild_id 1</b>. Tipea:",r:"INSERT INTO warriors (nickname, level, power, guild_id) VALUES ('Tanque', 10, 80, 1)",h:"4 columnas",n:2},
  {q:"Mete assassin con <b>nickname 'Sombra', level 5, guild_id 1</b>. Tipea:",r:"INSERT INTO assassins (nickname, level, guild_id) VALUES ('Sombra', 5, 1)",h:"3 columnas",n:2},
  {q:"Mete assassin con <b>nickname 'Novato', level 1, mentor_id 1, guild_id 1</b>. Tipea:",r:"INSERT INTO assassins (nickname, level, mentor_id, guild_id) VALUES ('Novato', 1, 1, 1)",h:"Con mentor",n:2},
  {q:"Mete match con <b>player_id 1, score 100, fecha '2024-01-01'</b>. Tipea:",r:"INSERT INTO matches (player_id, score, fecha) VALUES (1, 100, '2024-01-01')",h:"Con fecha",n:2},
  {q:"Mete player con <b>nickname 'Noob', level 1, guild_id 2</b>. Tipea:",r:"INSERT INTO players (nickname, level, guild_id) VALUES ('Noob', 1, 2)",h:"3 columnas",n:2},
  {q:"Mete player con <b>nickname 'Nuevo', level 1, created_at '2024-01-01'</b>. Tipea:",r:"INSERT INTO players (nickname, level, created_at) VALUES ('Nuevo', 1, '2024-01-01')",h:"Con created_at",n:2},
  {q:"Mete player con <b>nickname 'Hoy', level 1, created_at CURRENT_DATE</b>. Tipea:",r:"INSERT INTO players (nickname, level, created_at) VALUES ('Hoy', 1, CURRENT_DATE)",h:"Fecha de hoy",n:2},
  {q:"Mete assassin con <b>nickname 'Aprendiz', level 2, mentor_id 1</b>. Tipea:",r:"INSERT INTO assassins (nickname, level, mentor_id) VALUES ('Aprendiz', 2, 1)",h:"Con mentor",n:2},
  {q:"Mete player con <b>nickname 'Veterano', level 25, guild_id 1</b>. Tipea:",r:"INSERT INTO players (nickname, level, guild_id) VALUES ('Veterano', 25, 1)",h:"3 columnas",n:2},
  {q:"Mete match con <b>player_id 2, score 200, fecha '2024-06-01'</b>. Tipea:",r:"INSERT INTO matches (player_id, score, fecha) VALUES (2, 200, '2024-06-01')",h:"Con fecha",n:2},
  {q:"Mete player con <b>level 1, nickname 'Nuevo'</b> en ese orden de columnas. Tipea:",r:"INSERT INTO players (level, nickname) VALUES (1, 'Nuevo')",h:"Orden importa",n:2},
  {q:"Mete warrior con <b>power 80, nickname 'Tanque'</b> en ese orden. Tipea:",r:"INSERT INTO warriors (power, nickname) VALUES (80, 'Tanque')",h:"Orden importa",n:2},
  {q:"Mete player con <b>nickname 'SinGuild', level 3, guild_id NULL</b>. Tipea:",r:"INSERT INTO players (nickname, level, guild_id) VALUES ('SinGuild', 3, NULL)",h:"NULL sin comillas",n:2},
  {q:"Mete assassin con <b>nickname 'SinMentor', level 3, mentor_id NULL</b>. Tipea:",r:"INSERT INTO assassins (nickname, level, mentor_id) VALUES ('SinMentor', 3, NULL)",h:"NULL sin comillas",n:2},
  {q:"Mete dos players: <b>('Uno', 1) y ('Dos', 2)</b> en nickname, level. Tipea:",r:"INSERT INTO players (nickname, level) VALUES ('Uno', 1), ('Dos', 2)",h:"Doble INSERT",n:3},
  {q:"Mete dos assassins: <b>('Uno', 1) y ('Dos', 2)</b> en nickname, level. Tipea:",r:"INSERT INTO assassins (nickname, level) VALUES ('Uno', 1), ('Dos', 2)",h:"Doble INSERT",n:3},
  {q:"Mete dos guilds: <b>('Dragon') y ('Nova')</b> en name. Tipea:",r:"INSERT INTO guilds (name) VALUES ('Dragon'), ('Nova')",h:"Doble INSERT",n:3},
  {q:"Mete dos warriors: <b>('Uno', 50) y ('Dos', 60)</b> en nickname, power. Tipea:",r:"INSERT INTO warriors (nickname, power) VALUES ('Uno', 50), ('Dos', 60)",h:"Doble INSERT",n:3},
  {q:"Mete tres players: <b>('Uno', 1), ('Dos', 2) y ('Tres', 3)</b> en nickname, level. Tipea:",r:"INSERT INTO players (nickname, level) VALUES ('Uno', 1), ('Dos', 2), ('Tres', 3)",h:"Triple INSERT",n:3},
  {q:"Copia a champions <b>nickname, level</b> de players donde <b>level > 15</b>. Tipea:",r:"INSERT INTO champions (nickname, level) SELECT nickname, level FROM players WHERE level > 15",h:"INSERT SELECT",n:3},
  {q:"Copia a gods <b>nickname, level</b> de champions donde <b>level > 20</b>. Tipea:",r:"INSERT INTO gods (nickname, level) SELECT nickname, level FROM champions WHERE level > 20",h:"INSERT SELECT",n:3},
  {q:"Copia a assassins <b>nickname, level, guild_id</b> de players donde <b>guild_id = 1</b>. Tipea:",r:"INSERT INTO assassins (nickname, level, guild_id) SELECT nickname, level, guild_id FROM players WHERE guild_id = 1",h:"INSERT SELECT 3 col",n:3},
  {q:"Copia a warriors <b>nickname, level, guild_id</b> de assassins donde <b>level > 15</b>. Tipea:",r:"INSERT INTO warriors (nickname, level, guild_id) SELECT nickname, level, guild_id FROM assassins WHERE level > 15",h:"INSERT SELECT",n:3},
  {q:"Mete player con <b>nickname 'Nuevo', level 1</b> RETURNING <b>id</b>. Tipea:",r:"INSERT INTO players (nickname, level) VALUES ('Nuevo', 1) RETURNING id",h:"RETURNING",n:3},
  {q:"Mete guild con <b>name 'Dragon'</b> RETURNING <b>id, name</b>. Tipea:",r:"INSERT INTO guilds (name) VALUES ('Dragon') RETURNING id, name",h:"RETURNING",n:3},
  {q:"Mete guild con <b>id 1, name 'Nova'</b> y si ya existe ese id, <b>no hagas nada</b> con ON CONFLICT. Tipea:",r:"INSERT INTO guilds (id, name) VALUES (1, 'Nova') ON CONFLICT (id) DO NOTHING",h:"ON CONFLICT DO NOTHING",n:3},
  {q:"Mete guild con <b>id 1, name 'Nova2'</b> y si ya existe, <b>actualiza el name</b> con ON CONFLICT DO UPDATE. Tipea:",r:"INSERT INTO guilds (id, name) VALUES (1, 'Nova2') ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name",h:"ON CONFLICT DO UPDATE",n:3},
  {q:"Mete player con <b>nickname 'Final', level 30, guild_id 1, referido_id NULL, created_at '2024-12-31'</b>. Tipea:",r:"INSERT INTO players (nickname, level, guild_id, referido_id, created_at) VALUES ('Final', 30, 1, NULL, '2024-12-31')",h:"5 columnas",n:3},
  {q:"BOSS: Mete assassin con <b>nickname 'Maestro', level 30, mentor_id NULL, guild_id 1</b> RETURNING <b>id</b>. Tipea:",r:"INSERT INTO assassins (nickname, level, mentor_id, guild_id) VALUES ('Maestro', 30, NULL, 1) RETURNING id",h:"BOSS INSERT",n:3}
],
update: [
  {q:"TEORÍA 1/10 - Tablas: players(id, nickname, level, guild_id, referido_id, created_at), warriors(id, nickname, level, power, guild_id), assassins(id, nickname, level, mentor_id, guild_id), champions(id, nickname, level), gods(id, nickname, level), guilds(id, name), matches(id, player_id, score, fecha). ¿Qué hace UPDATE?",r:"Cambia datos que ya existen",h:"UPDATE cambia"},
  {q:"TEORÍA 2/10 - ¿Cómo es la estructura de UPDATE?",r:"UPDATE tabla SET columna = valor WHERE condicion",h:"UPDATE - SET - WHERE"},
  {q:"TEORÍA 3/10 - ¿Qué pasa si UPDATE no lleva WHERE?",r:"Le cambia a toda la tabla",h:"Sin WHERE, todos"},
  {q:"TEORÍA 4/10 - ¿Cómo subes level en 1?",r:"SET level = level + 1",h:"level + 1"},
  {q:"TEORÍA 5/10 - ¿Cómo cambias 2 columnas?",r:"SET level = 5, guild_id = 1, separadas con coma",h:"2 SET con coma"},
  {q:"TEORÍA 6/10 - ¿Cuál está CORRECTA?",r:"UPDATE players SET level = 5 WHERE id = 1;",h:"UPDATE con WHERE"},
  {q:"TEORÍA 7/10 - ¿Cuál está INCORRECTA?",r:"UPDATE players level = 5 WHERE id = 1;",h:"Falta SET"},
  {q:"TEORÍA 8/10 - ¿Cuál está CORRECTA subiendo level?",r:"UPDATE players SET level = level + 1 WHERE id = 1;",h:"level + 1"},
  {q:"TEORÍA 9/10 - ¿Cuál está INCORRECTA?",r:"UPDATE players SET level == 5 WHERE id = 1;",h:"Es un solo ="},
  {q:"TEORÍA 10/10 - ¿Cuál es PELIGROSA?",r:"UPDATE players SET level = 1;",h:"Sin WHERE, todos a 1"},
  {q:"Cambia <b>level = 5</b> en players donde <b>id = 1</b>. Tipea:",r:"UPDATE players SET level = 5 WHERE id = 1",h:"UPDATE",n:1},
  {q:"Cambia <b>level = level + 1</b> en players donde <b>id = 1</b>. Tipea:",r:"UPDATE players SET level = level + 1 WHERE id = 1",h:"Subir level",n:1},
  {q:"Cambia <b>level = level + 1</b> en assassins donde <b>id = 1</b>. Tipea:",r:"UPDATE assassins SET level = level + 1 WHERE id = 1",h:"Subir level",n:1},
  {q:"Cambia <b>power = power + 10</b> en warriors donde <b>id = 1</b>. Tipea:",r:"UPDATE warriors SET power = power + 10 WHERE id = 1",h:"Subir power",n:1},
  {q:"Cambia <b>nickname = 'Pro'</b> en players donde <b>id = 1</b>. Tipea:",r:"UPDATE players SET nickname = 'Pro' WHERE id = 1",h:"Cambiar nombre",n:1},
  {q:"Cambia <b>guild_id = NULL</b> en players donde <b>id = 1</b>. Tipea:",r:"UPDATE players SET guild_id = NULL WHERE id = 1",h:"Sacar del gremio",n:1},
  {q:"Cambia <b>mentor_id = NULL</b> en assassins donde <b>id = 1</b>. Tipea:",r:"UPDATE assassins SET mentor_id = NULL WHERE id = 1",h:"Quitar mentor",n:1},
  {q:"Cambia <b>name = 'Dragon'</b> en guilds donde <b>id = 1</b>. Tipea:",r:"UPDATE guilds SET name = 'Dragon' WHERE id = 1",h:"UPDATE guilds",n:1},
  {q:"Cambia <b>score = 100</b> en matches donde <b>id = 1</b>. Tipea:",r:"UPDATE matches SET score = 100 WHERE id = 1",h:"UPDATE matches",n:1},
  {q:"Cambia <b>guild_id = 1</b> en players donde <b>id = 2</b>. Tipea:",r:"UPDATE players SET guild_id = 1 WHERE id = 2",h:"Asignar gremio",n:1},
  {q:"Cambia <b>mentor_id = 1</b> en assassins donde <b>id = 2</b>. Tipea:",r:"UPDATE assassins SET mentor_id = 1 WHERE id = 2",h:"Asignar mentor",n:1},
  {q:"Cambia <b>level = 20</b> en champions donde <b>id = 1</b>. Tipea:",r:"UPDATE champions SET level = 20 WHERE id = 1",h:"UPDATE champions",n:1},
  {q:"Cambia <b>level = level + 5</b> en gods donde <b>id = 1</b>. Tipea:",r:"UPDATE gods SET level = level + 5 WHERE id = 1",h:"UPDATE gods",n:1},
  {q:"Cambia <b>referido_id = 1</b> en players donde <b>id = 2</b>. Tipea:",r:"UPDATE players SET referido_id = 1 WHERE id = 2",h:"Asignar referido",n:1},
  {q:"Cambia <b>level = 5, guild_id = 1</b> en players donde <b>id = 1</b>. Tipea:",r:"UPDATE players SET level = 5, guild_id = 1 WHERE id = 1",h:"2 columnas",n:2},
  {q:"Cambia <b>level = level + 1, guild_id = 2</b> en assassins donde <b>id = 2</b>. Tipea:",r:"UPDATE assassins SET level = level + 1, guild_id = 2 WHERE id = 2",h:"2 columnas",n:2},
  {q:"Cambia <b>level = 10, power = 80</b> en warriors donde <b>id = 1</b>. Tipea:",r:"UPDATE warriors SET level = 10, power = 80 WHERE id = 1",h:"2 columnas",n:2},
  {q:"Cambia <b>level = level + 1</b> en players donde <b>guild_id = 1</b>. Tipea:",r:"UPDATE players SET level = level + 1 WHERE guild_id = 1",h:"Todo el gremio",n:2},
  {q:"Cambia <b>level = level + 1</b> en players donde <b>level < 15</b>. Tipea:",r:"UPDATE players SET level = level + 1 WHERE level < 15",h:"UPDATE + WHERE",n:2},
  {q:"Cambia <b>power = power * 2</b> en warriors donde <b>power < 80</b>. Tipea:",r:"UPDATE warriors SET power = power * 2 WHERE power < 80",h:"Multiplicar",n:2},
  {q:"Cambia <b>level = level - 1</b> en players donde <b>level > 15</b>. Tipea:",r:"UPDATE players SET level = level - 1 WHERE level > 15",h:"Bajar level",n:2},
  {q:"Cambia <b>guild_id = 1</b> en players donde <b>guild_id IS NULL</b>. Tipea:",r:"UPDATE players SET guild_id = 1 WHERE guild_id IS NULL",h:"Asignar gremio",n:2},
  {q:"Cambia <b>mentor_id = 1</b> en assassins donde <b>mentor_id IS NULL</b>. Tipea:",r:"UPDATE assassins SET mentor_id = 1 WHERE mentor_id IS NULL",h:"WHERE + IS NULL",n:2},
  {q:"Cambia <b>nickname = LOWER(nickname)</b> en players donde <b>id = 1</b>. Tipea:",r:"UPDATE players SET nickname = LOWER(nickname) WHERE id = 1",h:"LOWER",n:2},
  {q:"Cambia <b>nickname = UPPER(nickname)</b> en champions donde <b>level > 15</b>. Tipea:",r:"UPDATE champions SET nickname = UPPER(nickname) WHERE level > 15",h:"UPPER",n:2},
  {q:"Cambia <b>score = score + 10</b> en matches donde <b>player_id = 1</b>. Tipea:",r:"UPDATE matches SET score = score + 10 WHERE player_id = 1",h:"UPDATE matches",n:2},
  {q:"Cambia <b>nickname = TRIM(nickname)</b> en players donde <b>nickname <> TRIM(nickname)</b>. Tipea:",r:"UPDATE players SET nickname = TRIM(nickname) WHERE nickname <> TRIM(nickname)",h:"Limpiar espacios",n:3},
  {q:"Cambia <b>level = 1</b> en players donde <b>level IS NULL</b>. Tipea:",r:"UPDATE players SET level = 1 WHERE level IS NULL",h:"Rellenar NULL",n:3},
  {q:"Cambia <b>level = COALESCE(level, 1)</b> en assassins donde <b>level IS NULL</b>. Tipea:",r:"UPDATE assassins SET level = COALESCE(level, 1) WHERE level IS NULL",h:"COALESCE",n:3},
  {q:"Cambia <b>guild_id = (SELECT MIN(id) FROM guilds)</b> en players donde <b>id = 1</b>. Tipea:",r:"UPDATE players SET guild_id = (SELECT MIN(id) FROM guilds) WHERE id = 1",h:"UPDATE + subquery",n:3},
  {q:"Cambia <b>level = level + 1</b> en players donde <b>level < (SELECT AVG(level) FROM players)</b>. Tipea:",r:"UPDATE players SET level = level + 1 WHERE level < (SELECT AVG(level) FROM players)",h:"UPDATE + subquery",n:3},
  {q:"Cambia <b>level = level + 1</b> en players donde <b>EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id AND matches.score > 100)</b>. Tipea:",r:"UPDATE players SET level = level + 1 WHERE EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id AND matches.score > 100)",h:"UPDATE + EXISTS",n:3},
  {q:"Cambia <b>fecha = '2024-01-01'</b> en matches donde <b>fecha IS NULL</b>. Tipea:",r:"UPDATE matches SET fecha = '2024-01-01' WHERE fecha IS NULL",h:"Rellenar fecha",n:3},
  {q:"Cambia <b>created_at = '2024-01-01'</b> en players donde <b>created_at IS NULL</b>. Tipea:",r:"UPDATE players SET created_at = '2024-01-01' WHERE created_at IS NULL",h:"Rellenar fecha",n:3},
  {q:"Cambia <b>level = CASE WHEN level > 15 THEN level + 5 ELSE level + 1 END</b> en players donde <b>guild_id = 1</b>. Tipea:",r:"UPDATE players SET level = CASE WHEN level > 15 THEN level + 5 ELSE level + 1 END WHERE guild_id = 1",h:"UPDATE + CASE",n:3},
  {q:"Cambia <b>level = level + 1</b> en players donde <b>id IN (SELECT player_id FROM matches WHERE score > 100)</b>. Tipea:",r:"UPDATE players SET level = level + 1 WHERE id IN (SELECT player_id FROM matches WHERE score > 100)",h:"UPDATE + IN",n:3},
  {q:"Cambia <b>level = 5</b> en players donde <b>id = 1</b> RETURNING <b>id, nickname, level</b>. Tipea:",r:"UPDATE players SET level = 5 WHERE id = 1 RETURNING id, nickname, level",h:"RETURNING",n:3},
  {q:"Cambia <b>power = 999</b> en warriors donde <b>id = 1</b> RETURNING <b>id</b>. Tipea:",r:"UPDATE warriors SET power = 999 WHERE id = 1 RETURNING id",h:"RETURNING",n:3},
  {q:"Cambia <b>nickname = 'SinNombre'</b> en players donde <b>nickname IS NULL OR TRIM(nickname) = ''</b>. Tipea:",r:"UPDATE players SET nickname = 'SinNombre' WHERE nickname IS NULL OR TRIM(nickname) = ''",h:"Limpiar vacíos",n:3},
  {q:"BOSS: Cambia <b>level = level + 2, guild_id = (SELECT MIN(id) FROM guilds)</b> en players donde <b>level > 15 AND guild_id IS NULL</b> RETURNING <b>id, nickname</b>. Tipea:",r:"UPDATE players SET level = level + 2, guild_id = (SELECT MIN(id) FROM guilds) WHERE level > 15 AND guild_id IS NULL RETURNING id, nickname",h:"BOSS UPDATE",n:3}
],
delete: [
  {q:"TEORÍA 1/10 - Tablas: players(id, nickname, level, guild_id, referido_id, created_at), warriors(id, nickname, level, power, guild_id), assassins(id, nickname, level, mentor_id, guild_id), champions(id, nickname, level), gods(id, nickname, level), guilds(id, name), matches(id, player_id, score, fecha). ¿Qué hace DELETE?",r:"Borra filas",h:"DELETE borra"},
  {q:"TEORÍA 2/10 - ¿Por qué DELETE siempre lleva WHERE?",r:"Porque sin WHERE borras toda la tabla",h:"Sin WHERE todo"},
  {q:"TEORÍA 3/10 - ¿Cómo es la estructura de DELETE?",r:"DELETE FROM tabla WHERE condicion",h:"DELETE FROM - WHERE"},
  {q:"TEORÍA 4/10 - ¿DELETE borra la tabla o las filas?",r:"Las filas, la tabla se queda",h:"Borra filas"},
  {q:"TEORÍA 5/10 - ¿Antes de borrar, qué haces?",r:"Primero un SELECT con el mismo WHERE para ver qué vas a borrar",h:"SELECT antes de DELETE"},
  {q:"TEORÍA 6/10 - ¿Cuál está CORRECTA?",r:"DELETE FROM players WHERE id = 1;",h:"DELETE + WHERE"},
  {q:"TEORÍA 7/10 - ¿Cuál es PELIGROSA?",r:"DELETE FROM players;",h:"Falta WHERE, borra todo"},
  {q:"TEORÍA 8/10 - ¿Cuál está CORRECTA con IS NULL?",r:"DELETE FROM players WHERE level IS NULL;",h:"DELETE + IS NULL"},
  {q:"TEORÍA 9/10 - ¿Cuál está INCORRECTA?",r:"DELETE players WHERE id = 1;",h:"Falta FROM"},
  {q:"TEORÍA 10/10 - ¿Cuál está CORRECTA con NOT EXISTS?",r:"DELETE FROM players WHERE NOT EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id);",h:"Borrar inactivos"},
  {q:"Borra players donde <b>id = 1</b>. Tipea:",r:"DELETE FROM players WHERE id = 1",h:"DELETE id",n:1},
  {q:"Borra warriors donde <b>id = 1</b>. Tipea:",r:"DELETE FROM warriors WHERE id = 1",h:"DELETE warriors",n:1},
  {q:"Borra assassins donde <b>id = 1</b>. Tipea:",r:"DELETE FROM assassins WHERE id = 1",h:"DELETE assassins",n:1},
  {q:"Borra champions donde <b>id = 1</b>. Tipea:",r:"DELETE FROM champions WHERE id = 1",h:"DELETE champions",n:1},
  {q:"Borra gods donde <b>id = 1</b>. Tipea:",r:"DELETE FROM gods WHERE id = 1",h:"DELETE gods",n:1},
  {q:"Borra guilds donde <b>id = 1</b>. Tipea:",r:"DELETE FROM guilds WHERE id = 1",h:"DELETE guilds",n:1},
  {q:"Borra matches donde <b>id = 1</b>. Tipea:",r:"DELETE FROM matches WHERE id = 1",h:"DELETE matches",n:1},
  {q:"Borra players donde <b>level IS NULL</b>. Tipea:",r:"DELETE FROM players WHERE level IS NULL",h:"DELETE NULL",n:1},
  {q:"Borra assassins donde <b>mentor_id IS NULL</b>. Tipea:",r:"DELETE FROM assassins WHERE mentor_id IS NULL",h:"DELETE NULL",n:1},
  {q:"Borra players donde <b>guild_id IS NULL</b>. Tipea:",r:"DELETE FROM players WHERE guild_id IS NULL",h:"DELETE NULL",n:1},
  {q:"Borra warriors donde <b>guild_id IS NULL</b>. Tipea:",r:"DELETE FROM warriors WHERE guild_id IS NULL",h:"DELETE NULL",n:1},
  {q:"Borra players donde <b>nickname IS NULL</b>. Tipea:",r:"DELETE FROM players WHERE nickname IS NULL",h:"DELETE sucio",n:1},
  {q:"Borra players donde <b>level < 10</b>. Tipea:",r:"DELETE FROM players WHERE level < 10",h:"DELETE WHERE",n:2},
  {q:"Borra assassins donde <b>level < 10</b>. Tipea:",r:"DELETE FROM assassins WHERE level < 10",h:"DELETE WHERE",n:2},
  {q:"Borra warriors donde <b>power < 50</b>. Tipea:",r:"DELETE FROM warriors WHERE power < 50",h:"DELETE WHERE",n:2},
  {q:"Borra matches donde <b>score < 50</b>. Tipea:",r:"DELETE FROM matches WHERE score < 50",h:"DELETE WHERE",n:2},
  {q:"Borra matches donde <b>score = 0</b>. Tipea:",r:"DELETE FROM matches WHERE score = 0",h:"DELETE WHERE",n:2},
  {q:"Borra players donde <b>guild_id = 1</b>. Tipea:",r:"DELETE FROM players WHERE guild_id = 1",h:"DELETE guild",n:2},
  {q:"Borra matches donde <b>player_id = 1</b>. Tipea:",r:"DELETE FROM matches WHERE player_id = 1",h:"DELETE player_id",n:2},
  {q:"Borra assassins donde <b>mentor_id = 1</b>. Tipea:",r:"DELETE FROM assassins WHERE mentor_id = 1",h:"DELETE mentor",n:2},
  {q:"Borra champions donde <b>level < 20</b>. Tipea:",r:"DELETE FROM champions WHERE level < 20",h:"DELETE champions",n:2},
  {q:"Borra players donde <b>level BETWEEN 1 AND 10</b>. Tipea:",r:"DELETE FROM players WHERE level BETWEEN 1 AND 10",h:"DELETE BETWEEN",n:2},
  {q:"Borra assassins donde <b>id IN (1, 2, 3)</b>. Tipea:",r:"DELETE FROM assassins WHERE id IN (1, 2, 3)",h:"DELETE IN",n:2},
  {q:"Borra champions donde <b>nickname LIKE 'N%'</b>. Tipea:",r:"DELETE FROM champions WHERE nickname LIKE 'N%'",h:"DELETE LIKE",n:2},
  {q:"Borra players donde <b>level < 10 AND guild_id IS NULL</b>. Tipea:",r:"DELETE FROM players WHERE level < 10 AND guild_id IS NULL",h:"DELETE + AND",n:3},
  {q:"Borra assassins donde <b>level < 10 AND mentor_id IS NULL</b>. Tipea:",r:"DELETE FROM assassins WHERE level < 10 AND mentor_id IS NULL",h:"DELETE + AND",n:3},
  {q:"Borra matches donde <b>score < 50 OR fecha IS NULL</b>. Tipea:",r:"DELETE FROM matches WHERE score < 50 OR fecha IS NULL",h:"DELETE + OR",n:3},
  {q:"Borra warriors donde <b>nickname IS NULL OR power IS NULL</b>. Tipea:",r:"DELETE FROM warriors WHERE nickname IS NULL OR power IS NULL",h:"DELETE sucio",n:3},
  {q:"Borra players donde <b>created_at < '2024-06-01'</b>. Tipea:",r:"DELETE FROM players WHERE created_at < '2024-06-01'",h:"DELETE fecha",n:3},
  {q:"Borra matches donde <b>fecha < '2024-06-01'</b>. Tipea:",r:"DELETE FROM matches WHERE fecha < '2024-06-01'",h:"DELETE fecha",n:3},
  {q:"Borra players donde <b>TRIM(nickname) = ''</b>. Tipea:",r:"DELETE FROM players WHERE TRIM(nickname) = ''",h:"DELETE sucio",n:3},
  {q:"Borra players donde <b>NOT EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id)</b>. Tipea:",r:"DELETE FROM players WHERE NOT EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id)",h:"Borrar inactivos",n:3},
  {q:"Borra guilds donde <b>NOT EXISTS (SELECT 1 FROM players WHERE players.guild_id = guilds.id)</b>. Tipea:",r:"DELETE FROM guilds WHERE NOT EXISTS (SELECT 1 FROM players WHERE players.guild_id = guilds.id)",h:"Gremios vacíos",n:3},
  {q:"Borra players donde <b>id NOT IN (SELECT player_id FROM matches)</b>. Tipea:",r:"DELETE FROM players WHERE id NOT IN (SELECT player_id FROM matches)",h:"DELETE NOT IN",n:3},
  {q:"Borra assassins donde <b>id NOT IN (SELECT mentor_id FROM assassins WHERE mentor_id IS NOT NULL)</b>. Tipea:",r:"DELETE FROM assassins WHERE id NOT IN (SELECT mentor_id FROM assassins WHERE mentor_id IS NOT NULL)",h:"DELETE NOT IN",n:3},
  {q:"Borra matches donde <b>player_id NOT IN (SELECT id FROM players)</b>. Tipea:",r:"DELETE FROM matches WHERE player_id NOT IN (SELECT id FROM players)",h:"Partidas huérfanas",n:3},
  {q:"Borra players donde <b>level < (SELECT AVG(level) FROM players)</b>. Tipea:",r:"DELETE FROM players WHERE level < (SELECT AVG(level) FROM players)",h:"DELETE + subquery",n:3},
  {q:"Borra players donde <b>id = 1</b> RETURNING <b>id</b>. Tipea:",r:"DELETE FROM players WHERE id = 1 RETURNING id",h:"RETURNING",n:3},
  {q:"Borra matches donde <b>score = 0</b> RETURNING <b>id, player_id</b>. Tipea:",r:"DELETE FROM matches WHERE score = 0 RETURNING id, player_id",h:"RETURNING",n:3},
  {q:"Borra duplicados de players dejando el id menor: donde <b>id NOT IN (SELECT MIN(id) FROM players GROUP BY nickname)</b>. Tipea:",r:"DELETE FROM players WHERE id NOT IN (SELECT MIN(id) FROM players GROUP BY nickname)",h:"Borrar duplicados",n:3},
  {q:"Borra players donde <b>guild_id = (SELECT MIN(id) FROM guilds)</b>. Tipea:",r:"DELETE FROM players WHERE guild_id = (SELECT MIN(id) FROM guilds)",h:"DELETE + subquery",n:3},
  {q:"BOSS: Borra assassins donde <b>level < 10 AND mentor_id IS NULL</b> RETURNING <b>id, nickname</b>. Tipea:",r:"DELETE FROM assassins WHERE level < 10 AND mentor_id IS NULL RETURNING id, nickname",h:"BOSS DELETE",n:3}
],
sucios: [
  {q:"TEORÍA 1/10 - Tablas: players(id, nickname, level, guild_id, referido_id, created_at), warriors(id, nickname, level, power, guild_id), assassins(id, nickname, level, mentor_id, guild_id), champions(id, nickname, level), gods(id, nickname, level), guilds(id, name), matches(id, player_id, score, fecha). ¿Qué es un dato sucio?",r:"NULL, espacios, mayúsculas mezcladas, duplicados, vacíos",h:"Dato sucio"},
  {q:"TEORÍA 2/10 - ¿Cómo encuentras NULL?",r:"WHERE columna IS NULL",h:"IS NULL"},
  {q:"TEORÍA 3/10 - ¿Cómo encuentras vacíos y espacios?",r:"WHERE TRIM(nickname) = ''",h:"TRIM vacío"},
  {q:"TEORÍA 4/10 - ¿Cómo encuentras duplicados?",r:"GROUP BY nickname HAVING COUNT(*) > 1",h:"Duplicados"},
  {q:"TEORÍA 5/10 - ¿Orden para limpiar?",r:"Primero SELECT para ver, luego UPDATE o DELETE",h:"Ver antes de tocar"},
  {q:{sqlite:"TEORÍA 6/10 - ¿Cuál está CORRECTA buscando NULL?",
      postgres:"TEORÍA 6/10 - ¿Qué hace nickname IS DISTINCT FROM TRIM(nickname)?"},
   r:{sqlite:"SELECT * FROM players WHERE nickname IS NULL;",
      postgres:"Compara tratando NULL como valor, no se te escapan los NULL"},
   h:{sqlite:"IS NULL", postgres:"IS DISTINCT FROM"}},
  {q:"TEORÍA 7/10 - ¿Cuál está INCORRECTA?",r:"SELECT * FROM players WHERE nickname = NULL;",h:"NULL va con IS"},
  {q:{sqlite:"TEORÍA 8/10 - ¿Cuál está CORRECTA limpiando nombre?",
      postgres:"TEORÍA 8/10 - ¿Cómo encuentras nombres con números en Postgres?"},
   r:{sqlite:"SELECT LOWER(TRIM(nickname)) AS nombre FROM players;",
      postgres:"WHERE nickname ~ '[0-9]', el ~ es expresión regular"},
   h:{sqlite:"LOWER TRIM", postgres:"~ es regex"}},
  {q:"TEORÍA 9/10 - ¿Cuál está CORRECTA buscando duplicados?",r:"SELECT nickname, COUNT(*) AS total FROM players GROUP BY nickname HAVING COUNT(*) > 1;",h:"Duplicados"},
  {q:"TEORÍA 10/10 - ¿Cuál está INCORRECTA?",r:"DELETE FROM players WHERE nickname = '' OR nickname = NULL;",h:"NULL va con IS NULL"},
  {q:"Muestra * de players donde <b>nickname IS NULL</b>. Tipea:",r:"SELECT * FROM players WHERE nickname IS NULL",h:"Buscar NULL",n:1},
  {q:"Muestra * de players donde <b>level IS NULL</b>. Tipea:",r:"SELECT * FROM players WHERE level IS NULL",h:"Buscar NULL",n:1},
  {q:"Muestra * de players donde <b>guild_id IS NULL</b>. Tipea:",r:"SELECT * FROM players WHERE guild_id IS NULL",h:"Sin gremio",n:1},
  {q:"Muestra * de assassins donde <b>mentor_id IS NULL</b>. Tipea:",r:"SELECT * FROM assassins WHERE mentor_id IS NULL",h:"Sin mentor",n:1},
  {q:"Muestra * de matches donde <b>fecha IS NULL</b>. Tipea:",r:"SELECT * FROM matches WHERE fecha IS NULL",h:"Sin fecha",n:1},
  {q:"Muestra * de players donde <b>created_at IS NULL</b>. Tipea:",r:"SELECT * FROM players WHERE created_at IS NULL",h:"Sin fecha",n:1},
  {q:"Muestra <b>TRIM(nickname) AS nombre</b> de players. Tipea:",r:"SELECT TRIM(nickname) AS nombre FROM players",h:"TRIM",n:1},
  {q:"Muestra <b>LOWER(TRIM(nickname)) AS nombre</b> de players. Tipea:",r:"SELECT LOWER(TRIM(nickname)) AS nombre FROM players",h:"LOWER TRIM",n:1},
  {q:{sqlite:"Muestra <b>UPPER(TRIM(nickname)) AS nombre</b> de champions. Tipea:",
      postgres:"Muestra <b>INITCAP(TRIM(nickname)) AS nombre</b> de champions. Tipea:"},
   r:{sqlite:"SELECT UPPER(TRIM(nickname)) AS nombre FROM champions",
      postgres:"SELECT INITCAP(TRIM(nickname)) AS nombre FROM champions"},
   h:{sqlite:"UPPER TRIM", postgres:"INITCAP TRIM"},n:1},
  {q:"Muestra <b>COALESCE(nickname, 'SIN NOMBRE') AS nombre</b> de players. Tipea:",r:"SELECT COALESCE(nickname, 'SIN NOMBRE') AS nombre FROM players",h:"COALESCE",n:1},
  {q:"Muestra <b>COALESCE(level, 1) AS level</b> de players. Tipea:",r:"SELECT COALESCE(level, 1) AS level FROM players",h:"COALESCE level",n:1},
  {q:"Muestra <b>COALESCE(guild_id, 0) AS guild_id</b> de assassins. Tipea:",r:"SELECT COALESCE(guild_id, 0) AS guild_id FROM assassins",h:"COALESCE guild",n:1},
  {q:"Muestra * de players donde <b>TRIM(nickname) = ''</b>. Tipea:",r:"SELECT * FROM players WHERE TRIM(nickname) = ''",h:"Vacíos",n:2},
  {q:"Muestra * de players donde <b>nickname IS NULL OR TRIM(nickname) = ''</b>. Tipea:",r:"SELECT * FROM players WHERE nickname IS NULL OR TRIM(nickname) = ''",h:"NULL o vacío",n:2},
  {q:{sqlite:"Muestra * de players donde <b>nickname <> TRIM(nickname)</b>. Tipea:",
      postgres:"Muestra * de players donde <b>nickname IS DISTINCT FROM TRIM(nickname)</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE nickname <> TRIM(nickname)",
      postgres:"SELECT * FROM players WHERE nickname IS DISTINCT FROM TRIM(nickname)"},
   h:{sqlite:"Con espacios", postgres:"IS DISTINCT FROM"},n:2},
  {q:"Muestra * de guilds donde <b>name IS NULL OR TRIM(name) = ''</b>. Tipea:",r:"SELECT * FROM guilds WHERE name IS NULL OR TRIM(name) = ''",h:"Gremios sucios",n:2},
  {q:"Muestra * de matches donde <b>score IS NULL OR score < 0</b>. Tipea:",r:"SELECT * FROM matches WHERE score IS NULL OR score < 0",h:"Score sucio",n:2},
  {q:"Muestra * de players donde <b>level < 0 OR level > 100</b>. Tipea:",r:"SELECT * FROM players WHERE level < 0 OR level > 100",h:"Level imposible",n:2},
  {q:"Muestra * de warriors donde <b>power IS NULL OR power < 0</b>. Tipea:",r:"SELECT * FROM warriors WHERE power IS NULL OR power < 0",h:"Power sucio",n:2},
  {q:"Muestra * de players donde <b>LENGTH(TRIM(nickname)) < 3</b>. Tipea:",r:"SELECT * FROM players WHERE LENGTH(TRIM(nickname)) < 3",h:"Nombres cortos",n:2},
  {q:{sqlite:"Muestra * de players donde <b>nickname GLOB '*[0-9]*'</b>, o sea con números. Tipea:",
      postgres:"Muestra * de players donde <b>nickname ~ '[0-9]'</b>, o sea con números. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE nickname GLOB '*[0-9]*'",
      postgres:"SELECT * FROM players WHERE nickname ~ '[0-9]'"},
   h:{sqlite:"GLOB busca patrón", postgres:"~ es regex"},n:2},
  {q:"Muestra <b>nickname, COUNT(*) AS total</b> de players GROUP BY <b>nickname</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT nickname, COUNT(*) AS total FROM players GROUP BY nickname HAVING COUNT(*) > 1",h:"Duplicados",n:2},
  {q:"Muestra <b>name, COUNT(*) AS total</b> de guilds GROUP BY <b>name</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT name, COUNT(*) AS total FROM guilds GROUP BY name HAVING COUNT(*) > 1",h:"Gremios duplicados",n:2},
  {q:"Muestra <b>COUNT(*) AS sucios</b> de players donde <b>nickname IS NULL OR TRIM(nickname) = '' OR level IS NULL</b>. Tipea:",r:"SELECT COUNT(*) AS sucios FROM players WHERE nickname IS NULL OR TRIM(nickname) = '' OR level IS NULL",h:"Contar sucios",n:2},
  {q:"Muestra <b>LOWER(TRIM(nickname)) AS nombre, COUNT(*) AS total</b> de players GROUP BY <b>LOWER(TRIM(nickname))</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT LOWER(TRIM(nickname)) AS nombre, COUNT(*) AS total FROM players GROUP BY LOWER(TRIM(nickname)) HAVING COUNT(*) > 1",h:"Duplicados sucios",n:3},
  {q:"Muestra * de matches donde <b>player_id NOT IN (SELECT id FROM players)</b>. Tipea:",r:"SELECT * FROM matches WHERE player_id NOT IN (SELECT id FROM players)",h:"Huérfanos",n:3},
  {q:"Muestra * de players donde <b>guild_id IS NOT NULL AND guild_id NOT IN (SELECT id FROM guilds)</b>. Tipea:",r:"SELECT * FROM players WHERE guild_id IS NOT NULL AND guild_id NOT IN (SELECT id FROM guilds)",h:"Gremio fantasma",n:3},
  {q:"Muestra * de assassins donde <b>mentor_id IS NOT NULL AND mentor_id NOT IN (SELECT id FROM assassins)</b>. Tipea:",r:"SELECT * FROM assassins WHERE mentor_id IS NOT NULL AND mentor_id NOT IN (SELECT id FROM assassins)",h:"Mentor fantasma",n:3},
  {q:"Cambia <b>nickname = TRIM(nickname)</b> en players donde <b>nickname <> TRIM(nickname)</b>. Tipea:",r:"UPDATE players SET nickname = TRIM(nickname) WHERE nickname <> TRIM(nickname)",h:"Limpiar espacios",n:3},
  {q:"Cambia <b>nickname = LOWER(TRIM(nickname))</b> en players donde <b>nickname IS NOT NULL</b>. Tipea:",r:"UPDATE players SET nickname = LOWER(TRIM(nickname)) WHERE nickname IS NOT NULL",h:"Normalizar",n:3},
  {q:"Cambia <b>level = 1</b> en players donde <b>level IS NULL</b>. Tipea:",r:"UPDATE players SET level = 1 WHERE level IS NULL",h:"Rellenar NULL",n:3},
  {q:"Cambia <b>nickname = 'SinNombre'</b> en players donde <b>nickname IS NULL OR TRIM(nickname) = ''</b>. Tipea:",r:"UPDATE players SET nickname = 'SinNombre' WHERE nickname IS NULL OR TRIM(nickname) = ''",h:"Rellenar nombre",n:3},
  {q:"Cambia <b>score = 0</b> en matches donde <b>score IS NULL OR score < 0</b>. Tipea:",r:"UPDATE matches SET score = 0 WHERE score IS NULL OR score < 0",h:"Arreglar score",n:3},
  {q:"Cambia <b>guild_id = NULL</b> en players donde <b>guild_id IS NOT NULL AND guild_id NOT IN (SELECT id FROM guilds)</b>. Tipea:",r:"UPDATE players SET guild_id = NULL WHERE guild_id IS NOT NULL AND guild_id NOT IN (SELECT id FROM guilds)",h:"Limpiar fantasma",n:3},
  {q:"Borra players donde <b>nickname IS NULL OR TRIM(nickname) = ''</b>. Tipea:",r:"DELETE FROM players WHERE nickname IS NULL OR TRIM(nickname) = ''",h:"Borrar sucios",n:3},
  {q:"Borra matches donde <b>player_id NOT IN (SELECT id FROM players)</b>. Tipea:",r:"DELETE FROM matches WHERE player_id NOT IN (SELECT id FROM players)",h:"Borrar huérfanos",n:3},
  {q:"Borra duplicados de players dejando el id menor: donde <b>id NOT IN (SELECT MIN(id) FROM players GROUP BY LOWER(TRIM(nickname)))</b>. Tipea:",r:"DELETE FROM players WHERE id NOT IN (SELECT MIN(id) FROM players GROUP BY LOWER(TRIM(nickname)))",h:"Borrar duplicados",n:3},
  {q:{sqlite:"Muestra <b>MIN(id) AS id, LOWER(TRIM(nickname)) AS nombre</b> de players GROUP BY <b>LOWER(TRIM(nickname))</b>. Tipea:",
      postgres:"Muestra <b>DISTINCT ON (LOWER(TRIM(nickname))) id, nickname</b> de players ORDER BY <b>LOWER(TRIM(nickname)), id ASC</b>. Tipea:"},
   r:{sqlite:"SELECT MIN(id) AS id, LOWER(TRIM(nickname)) AS nombre FROM players GROUP BY LOWER(TRIM(nickname))",
      postgres:"SELECT DISTINCT ON (LOWER(TRIM(nickname))) id, nickname FROM players ORDER BY LOWER(TRIM(nickname)), id ASC"},
   h:{sqlite:"MIN por grupo", postgres:"DISTINCT ON"},n:3},
  {q:"CTE <b>limpios</b> con <b>LOWER(TRIM(nickname)) AS nombre, COALESCE(level, 1) AS level, guild_id</b> de players donde <b>nickname IS NOT NULL AND TRIM(nickname) <> ''</b>, luego muestra * de limpios ORDER BY <b>level DESC</b>. Tipea:",r:"WITH limpios AS (SELECT LOWER(TRIM(nickname)) AS nombre, COALESCE(level, 1) AS level, guild_id FROM players WHERE nickname IS NOT NULL AND TRIM(nickname) <> '') SELECT * FROM limpios ORDER BY level DESC",h:"CTE limpio",n:3},
  {q:"Muestra <b>CASE WHEN nickname IS NULL THEN 'SIN NOMBRE' WHEN TRIM(nickname) = '' THEN 'VACIO' ELSE TRIM(nickname) END AS nombre</b> de players. Tipea:",r:"SELECT CASE WHEN nickname IS NULL THEN 'SIN NOMBRE' WHEN TRIM(nickname) = '' THEN 'VACIO' ELSE TRIM(nickname) END AS nombre FROM players",h:"CASE limpieza",n:3},
  {q:"Muestra <b>DISTINCT LOWER(TRIM(nickname)) AS nombre</b> de players donde <b>nickname IS NOT NULL</b> ORDER BY <b>nombre ASC</b>. Tipea:",r:"SELECT DISTINCT LOWER(TRIM(nickname)) AS nombre FROM players WHERE nickname IS NOT NULL ORDER BY nombre ASC",h:"DISTINCT limpio",n:3},
  {q:"BOSS: CTE <b>limpios</b> con <b>LOWER(TRIM(players.nickname)) AS nombre, COALESCE(players.level, 1) AS level, COALESCE(guilds.name, 'SIN GREMIO') AS gremio</b> LEFT JOIN pegando <b>players.guild_id = guilds.id</b> donde <b>players.nickname IS NOT NULL AND TRIM(players.nickname) <> ''</b>, luego muestra * de limpios donde <b>level > 10</b> ORDER BY <b>level DESC</b>. Tipea:",r:"WITH limpios AS (SELECT LOWER(TRIM(players.nickname)) AS nombre, COALESCE(players.level, 1) AS level, COALESCE(guilds.name, 'SIN GREMIO') AS gremio FROM players LEFT JOIN guilds ON players.guild_id = guilds.id WHERE players.nickname IS NOT NULL AND TRIM(players.nickname) <> '') SELECT * FROM limpios WHERE level > 10 ORDER BY level DESC",h:"BOSS SUCIOS",n:3}
],
  crear: [
  {q:"TEORÍA 1/10 - ¿Qué hace CREATE TABLE?",r:"Crea una tabla nueva, como construir tu gremio",h:"CREATE TABLE crea"},
  {q:"TEORÍA 2/10 - ¿Qué es PRIMARY KEY?",r:"El id único de cada fila, no se repite ni va vacío",h:"PRIMARY KEY único"},
  {q:"TEORÍA 3/10 - ¿Qué es FOREIGN KEY?",r:"Una columna que apunta al id de otra tabla, como guild_id apunta a guilds",h:"FOREIGN KEY apunta"},
  {q:"TEORÍA 4/10 - ¿Qué hace NOT NULL?",r:"Esa columna es obligatoria, no puede ir vacía",h:"NOT NULL obligatorio"},
  {q:"TEORÍA 5/10 - ¿Qué hace DEFAULT 1?",r:"Si no pones valor, se pone 1 solo",h:"DEFAULT valor solo"},
  {q:"TEORÍA 6/10 - ¿Qué hace UNIQUE?",r:"Ese valor no se puede repetir, como el nickname",h:"UNIQUE no repite"},
  {q:{sqlite:"TEORÍA 7/10 - ¿Cuál está CORRECTA?",
      postgres:"TEORÍA 7/10 - ¿Cómo haces que el id se llene solo en Postgres?"},
   r:{sqlite:"CREATE TABLE guilds (id INTEGER PRIMARY KEY, name TEXT);",
      postgres:"id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY"},
   h:{sqlite:"CREATE con PRIMARY KEY", postgres:"IDENTITY llena el id"}},
  {q:"TEORÍA 8/10 - ¿Cuál está INCORRECTA?",r:"CREATE TABLE guilds id INTEGER, name TEXT;",h:"Faltan paréntesis"},
  {q:"TEORÍA 9/10 - ¿Qué hace ALTER TABLE players ADD COLUMN power INTEGER?",r:"Agrega una columna nueva a una tabla que ya existe",h:"ALTER agrega columna"},
  {q:{sqlite:"TEORÍA 10/10 - ¿Qué hace DROP TABLE guilds?",
      postgres:"TEORÍA 10/10 - ¿Qué tipo usas pa una fecha en Postgres?"},
   r:{sqlite:"Borra la tabla completa con todo y datos",
      postgres:"DATE, no TEXT, si no pierdes las funciones de fecha"},
   h:{sqlite:"DROP borra todo", postgres:"DATE no TEXT"}},
  {q:"Crea tabla <b>guilds</b> con <b>id INTEGER, name TEXT</b>. Tipea:",r:"CREATE TABLE guilds (id INTEGER, name TEXT)",h:"CREATE base",n:1},
  {q:{sqlite:"Crea <b>guilds</b> con <b>id INTEGER PRIMARY KEY, name TEXT</b>. Tipea:",
      postgres:"Crea <b>guilds</b> con <b>id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, name TEXT</b>. Tipea:"},
   r:{sqlite:"CREATE TABLE guilds (id INTEGER PRIMARY KEY, name TEXT)",
      postgres:"CREATE TABLE guilds (id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, name TEXT)"},
   h:{sqlite:"PRIMARY KEY", postgres:"IDENTITY"},n:1},
  {q:"Crea <b>players</b> con <b>id INTEGER PRIMARY KEY, nickname TEXT NOT NULL</b>. Tipea:",r:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT NOT NULL)",h:"NOT NULL",n:1},
  {q:"Crea <b>players</b> con id PRIMARY KEY, nickname TEXT, <b>level INTEGER DEFAULT 1</b>. Tipea:",r:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT, level INTEGER DEFAULT 1)",h:"DEFAULT 1",n:1},
  {q:"Crea <b>players</b> con id PRIMARY KEY, <b>nickname TEXT UNIQUE</b>. Tipea:",r:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT UNIQUE)",h:"UNIQUE",n:1},
  {q:"Crea <b>matches</b> con id PRIMARY KEY, player_id INTEGER, score INTEGER. Tipea:",r:"CREATE TABLE matches (id INTEGER PRIMARY KEY, player_id INTEGER, score INTEGER)",h:"CREATE matches",n:1},
  {q:"Crea <b>warriors</b> con id PRIMARY KEY, nickname TEXT, power INTEGER. Tipea:",r:"CREATE TABLE warriors (id INTEGER PRIMARY KEY, nickname TEXT, power INTEGER)",h:"CREATE warriors",n:1},
  {q:"Crea <b>gods</b> con id PRIMARY KEY, nickname TEXT NOT NULL, level INTEGER. Tipea:",r:"CREATE TABLE gods (id INTEGER PRIMARY KEY, nickname TEXT NOT NULL, level INTEGER)",h:"CREATE gods",n:1},
  {q:{sqlite:"Crea <b>players</b> con id PRIMARY KEY, nickname TEXT, <b>created_at TEXT</b>. Tipea:",
      postgres:"Crea <b>players</b> con id PRIMARY KEY, nickname TEXT, <b>created_at DATE</b>. Tipea:"},
   r:{sqlite:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT, created_at TEXT)",
      postgres:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT, created_at DATE)"},
   h:{sqlite:"Fecha como TEXT", postgres:"Fecha como DATE"},n:1},
  {q:{sqlite:"Crea <b>players</b> con id PRIMARY KEY, nickname TEXT, <b>activo INTEGER DEFAULT 1</b>. Tipea:",
      postgres:"Crea <b>players</b> con id PRIMARY KEY, nickname TEXT, <b>activo BOOLEAN DEFAULT TRUE</b>. Tipea:"},
   r:{sqlite:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT, activo INTEGER DEFAULT 1)",
      postgres:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT, activo BOOLEAN DEFAULT TRUE)"},
   h:{sqlite:"Sin BOOLEAN, 1 y 0", postgres:"BOOLEAN TRUE FALSE"},n:1},
  {q:"Crea <b>players</b> con id PRIMARY KEY, nickname TEXT, <b>guild_id INTEGER REFERENCES guilds(id)</b>. Tipea:",r:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT, guild_id INTEGER REFERENCES guilds(id))",h:"REFERENCES",n:2},
  {q:"Crea <b>assassins</b> con id PRIMARY KEY, nickname TEXT, <b>mentor_id INTEGER REFERENCES assassins(id)</b>. Tipea:",r:"CREATE TABLE assassins (id INTEGER PRIMARY KEY, nickname TEXT, mentor_id INTEGER REFERENCES assassins(id))",h:"Se apunta a sí misma",n:2},
  {q:"Crea <b>players</b> solo si no existe con <b>CREATE TABLE IF NOT EXISTS</b>, id PRIMARY KEY, nickname TEXT. Tipea:",r:"CREATE TABLE IF NOT EXISTS players (id INTEGER PRIMARY KEY, nickname TEXT)",h:"IF NOT EXISTS",n:2},
  {q:"Agrega columna <b>power INTEGER</b> a players. Tipea:",r:"ALTER TABLE players ADD COLUMN power INTEGER",h:"ALTER ADD",n:2},
  {q:"Borra la tabla <b>guilds</b>. Tipea:",r:"DROP TABLE guilds",h:"DROP",n:2},
  {q:"Borra <b>matches</b> solo si existe con <b>DROP TABLE IF EXISTS</b>. Tipea:",r:"DROP TABLE IF EXISTS matches",h:"DROP IF EXISTS",n:2},
  {q:"Agrega columna <b>email TEXT</b> a players. Tipea:",r:"ALTER TABLE players ADD COLUMN email TEXT",h:"ALTER ADD",n:2},
  {q:"Quita la columna <b>power</b> de players con ALTER. Tipea:",r:"ALTER TABLE players DROP COLUMN power",h:"ALTER DROP COLUMN",n:2},
  {q:"Renombra la tabla <b>players</b> a <b>jugadores</b>. Tipea:",r:"ALTER TABLE players RENAME TO jugadores",h:"RENAME TO",n:2},
  {q:{sqlite:"Crea <b>players</b> con id PRIMARY KEY, nickname TEXT, <b>created_at TEXT DEFAULT CURRENT_DATE</b>. Tipea:",
      postgres:"Crea <b>players</b> con id PRIMARY KEY, nickname TEXT, <b>created_at DATE DEFAULT CURRENT_DATE</b>. Tipea:"},
   r:{sqlite:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT, created_at TEXT DEFAULT CURRENT_DATE)",
      postgres:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT, created_at DATE DEFAULT CURRENT_DATE)"},
   h:"DEFAULT fecha hoy",n:2},
  {q:{sqlite:"Crea <b>players</b> con id PRIMARY KEY, <b>nickname TEXT</b>, level INTEGER. Tipea:",
      postgres:"Crea <b>players</b> con id PRIMARY KEY, <b>nickname VARCHAR(50)</b>, level INTEGER. Tipea:"},
   r:{sqlite:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT, level INTEGER)",
      postgres:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname VARCHAR(50), level INTEGER)"},
   h:{sqlite:"TEXT sin límite", postgres:"VARCHAR con límite"},n:2},
  {q:{sqlite:"Crea <b>matches</b> con id PRIMARY KEY, player_id INTEGER, <b>fecha TEXT</b>. Tipea:",
      postgres:"Crea <b>matches</b> con id PRIMARY KEY, player_id INTEGER, <b>fecha DATE</b>. Tipea:"},
   r:{sqlite:"CREATE TABLE matches (id INTEGER PRIMARY KEY, player_id INTEGER, fecha TEXT)",
      postgres:"CREATE TABLE matches (id INTEGER PRIMARY KEY, player_id INTEGER, fecha DATE)"},
   h:{sqlite:"Fecha TEXT", postgres:"Fecha DATE"},n:2},
  {q:"Crea <b>players</b> con id PRIMARY KEY, nickname TEXT NOT NULL UNIQUE, level INTEGER DEFAULT 1. Tipea:",r:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT NOT NULL UNIQUE, level INTEGER DEFAULT 1)",h:"NOT NULL UNIQUE",n:2},
  {q:"Crea <b>guilds</b> solo si no existe, id PRIMARY KEY, name TEXT NOT NULL UNIQUE. Tipea:",r:"CREATE TABLE IF NOT EXISTS guilds (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE)",h:"IF NOT EXISTS",n:2},
  {q:"Crea <b>players</b> con level INTEGER <b>CHECK (level >= 1)</b>, id PRIMARY KEY, nickname TEXT. Tipea:",r:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT, level INTEGER CHECK (level >= 1))",h:"CHECK",n:3},
  {q:"Crea <b>warriors</b> con id PRIMARY KEY, nickname TEXT, power INTEGER CHECK (power >= 0), guild_id INTEGER REFERENCES guilds(id). Tipea:",r:"CREATE TABLE warriors (id INTEGER PRIMARY KEY, nickname TEXT, power INTEGER CHECK (power >= 0), guild_id INTEGER REFERENCES guilds(id))",h:"CHECK + REFERENCES",n:3},
  {q:"Crea <b>matches</b> con id PRIMARY KEY, player_id INTEGER REFERENCES players(id), score INTEGER DEFAULT 0. Tipea:",r:"CREATE TABLE matches (id INTEGER PRIMARY KEY, player_id INTEGER REFERENCES players(id), score INTEGER DEFAULT 0)",h:"REFERENCES players",n:3},
  {q:{sqlite:"Crea <b>players</b> con id INTEGER PRIMARY KEY <b>AUTOINCREMENT</b>, nickname TEXT. Tipea:",
      postgres:"Crea <b>players</b> con id INTEGER <b>GENERATED BY DEFAULT AS IDENTITY</b> PRIMARY KEY, nickname TEXT. Tipea:"},
   r:{sqlite:"CREATE TABLE players (id INTEGER PRIMARY KEY AUTOINCREMENT, nickname TEXT)",
      postgres:"CREATE TABLE players (id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, nickname TEXT)"},
   h:{sqlite:"AUTOINCREMENT", postgres:"IDENTITY"},n:3},
  {q:{sqlite:"Crea <b>players</b> con id PRIMARY KEY, nickname TEXT, <b>saldo REAL DEFAULT 0</b>. Tipea:",
      postgres:"Crea <b>players</b> con id PRIMARY KEY, nickname TEXT, <b>saldo NUMERIC(10, 2) DEFAULT 0</b>. Tipea:"},
   r:{sqlite:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT, saldo REAL DEFAULT 0)",
      postgres:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT, saldo NUMERIC(10, 2) DEFAULT 0)"},
   h:{sqlite:"REAL pa dinero", postgres:"NUMERIC pa dinero"},n:3},
  {q:"Agrega columna <b>guild_id INTEGER REFERENCES guilds(id)</b> a players. Tipea:",r:"ALTER TABLE players ADD COLUMN guild_id INTEGER REFERENCES guilds(id)",h:"ALTER + REFERENCES",n:3},
  {q:"Crea <b>assassins</b> completa: id PRIMARY KEY, nickname TEXT NOT NULL, level INTEGER DEFAULT 1, mentor_id INTEGER REFERENCES assassins(id), guild_id INTEGER REFERENCES guilds(id). Tipea:",r:"CREATE TABLE assassins (id INTEGER PRIMARY KEY, nickname TEXT NOT NULL, level INTEGER DEFAULT 1, mentor_id INTEGER REFERENCES assassins(id), guild_id INTEGER REFERENCES guilds(id))",h:"Assassins completa",n:3},
  {q:{sqlite:"Crea <b>players</b> completa: id PRIMARY KEY, nickname TEXT NOT NULL UNIQUE, level INTEGER DEFAULT 1, guild_id INTEGER REFERENCES guilds(id), referido_id INTEGER REFERENCES players(id), created_at TEXT. Tipea:",
      postgres:"Crea <b>players</b> completa: id IDENTITY PRIMARY KEY, nickname TEXT NOT NULL UNIQUE, level INTEGER DEFAULT 1, guild_id INTEGER REFERENCES guilds(id), referido_id INTEGER REFERENCES players(id), created_at DATE DEFAULT CURRENT_DATE. Tipea:"},
   r:{sqlite:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT NOT NULL UNIQUE, level INTEGER DEFAULT 1, guild_id INTEGER REFERENCES guilds(id), referido_id INTEGER REFERENCES players(id), created_at TEXT)",
      postgres:"CREATE TABLE players (id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, nickname TEXT NOT NULL UNIQUE, level INTEGER DEFAULT 1, guild_id INTEGER REFERENCES guilds(id), referido_id INTEGER REFERENCES players(id), created_at DATE DEFAULT CURRENT_DATE)"},
   h:"Players completa",n:3},
  {q:"Crea <b>matches</b> completa: id PRIMARY KEY, player_id INTEGER NOT NULL REFERENCES players(id), score INTEGER DEFAULT 0 CHECK (score >= 0). Tipea:",r:"CREATE TABLE matches (id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL REFERENCES players(id), score INTEGER DEFAULT 0 CHECK (score >= 0))",h:"Matches completa",n:3},
  {q:"Renombra la columna <b>nickname</b> a <b>apodo</b> en players. Tipea:",r:"ALTER TABLE players RENAME COLUMN nickname TO apodo",h:"RENAME COLUMN",n:3},
  {q:{sqlite:"Cambia el tipo de <b>level</b> a TEXT en players recreando la tabla, porque SQLite no deja ALTER TYPE. Tipea:",
      postgres:"Cambia el tipo de <b>level</b> a TEXT en players con ALTER. Tipea:"},
   r:{sqlite:"CREATE TABLE players_nueva (id INTEGER PRIMARY KEY, nickname TEXT, level TEXT)",
      postgres:"ALTER TABLE players ALTER COLUMN level TYPE TEXT"},
   h:{sqlite:"Recrear pa cambiar tipo", postgres:"ALTER TYPE"},n:3},
  {q:"Agrega una restricción <b>UNIQUE</b> con nombre <b>uq_nickname</b> a nickname en players. Tipea:",r:"ALTER TABLE players ADD CONSTRAINT uq_nickname UNIQUE (nickname)",h:"ADD CONSTRAINT UNIQUE",n:3},
  {q:"Agrega una restricción <b>CHECK</b> con nombre <b>ck_level</b> de <b>level >= 1</b> en players. Tipea:",r:"ALTER TABLE players ADD CONSTRAINT ck_level CHECK (level >= 1)",h:"ADD CONSTRAINT CHECK",n:3},
  {q:"Quita la restricción <b>uq_nickname</b> de players. Tipea:",r:"ALTER TABLE players DROP CONSTRAINT uq_nickname",h:"DROP CONSTRAINT",n:3},
  {q:"Ponle <b>DEFAULT 1</b> a level en players con ALTER. Tipea:",r:"ALTER TABLE players ALTER COLUMN level SET DEFAULT 1",h:"SET DEFAULT",n:3},
  {q:"Haz que <b>nickname</b> sea <b>NOT NULL</b> en players con ALTER. Tipea:",r:"ALTER TABLE players ALTER COLUMN nickname SET NOT NULL",h:"SET NOT NULL",n:3},
  {q:"Crea un índice <b>idx_players_guild</b> sobre <b>guild_id</b> en players. Tipea:",r:"CREATE INDEX idx_players_guild ON players (guild_id)",h:"CREATE INDEX",n:3},
  {q:{sqlite:"BOSS: Crea <b>players</b> de entrevista: id PRIMARY KEY, nickname TEXT NOT NULL UNIQUE, level INTEGER DEFAULT 1 CHECK (level >= 1), guild_id INTEGER REFERENCES guilds(id), created_at TEXT. Tipea:",
      postgres:"BOSS: Crea <b>players</b> de entrevista: id IDENTITY PRIMARY KEY, nickname TEXT NOT NULL UNIQUE, level INTEGER DEFAULT 1 CHECK (level >= 1), guild_id INTEGER REFERENCES guilds(id), created_at DATE DEFAULT CURRENT_DATE. Tipea:"},
   r:{sqlite:"CREATE TABLE players (id INTEGER PRIMARY KEY, nickname TEXT NOT NULL UNIQUE, level INTEGER DEFAULT 1 CHECK (level >= 1), guild_id INTEGER REFERENCES guilds(id), created_at TEXT)",
      postgres:"CREATE TABLE players (id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, nickname TEXT NOT NULL UNIQUE, level INTEGER DEFAULT 1 CHECK (level >= 1), guild_id INTEGER REFERENCES guilds(id), created_at DATE DEFAULT CURRENT_DATE)"},
   h:"BOSS CREATE",n:3}
],
index: [
  {q:"TEORÍA 1/10 - ¿Qué es un INDEX?",r:"Un atajo pa encontrar filas sin recorrer toda la tabla",h:"INDEX atajo"},
  {q:"TEORÍA 2/10 - Sin índice, ¿cómo busca SQLite?",r:"Recorre fila por fila toda la tabla, eso es SCAN",h:"SCAN recorre todo"},
  {q:"TEORÍA 3/10 - Con índice, ¿cómo busca?",r:"Va directo a la fila, eso es SEARCH",h:"SEARCH directo"},
  {q:"TEORÍA 4/10 - ¿Qué hace EXPLAIN QUERY PLAN?",r:"Te dice cómo va a buscar, si SCAN o SEARCH",h:"EXPLAIN muestra el plan"},
  {q:"TEORÍA 5/10 - ¿En qué columnas conviene índice?",r:"En las que buscas y pegas seguido, como nickname y guild_id",h:"Donde buscas seguido"},
  {q:"TEORÍA 6/10 - ¿Cuál es el costo de un índice?",r:"INSERT y UPDATE van más lentos porque actualizan el índice",h:"Escribir cuesta más"},
  {q:"TEORÍA 7/10 - ¿Cuál está CORRECTA?",r:"CREATE INDEX idx_players_nickname ON players(nickname);",h:"CREATE INDEX con ON"},
  {q:"TEORÍA 8/10 - ¿Cuál está INCORRECTA?",r:"CREATE INDEX ON players(nickname);",h:"Falta el nombre del índice"},
  {q:"TEORÍA 9/10 - ¿La PRIMARY KEY ya trae índice?",r:"Sí, buscar por id ya es rápido sin crear nada",h:"PK ya es índice"},
  {q:"TEORÍA 10/10 - ¿Qué hace DROP INDEX idx_players_nickname?",r:"Borra el índice, la tabla y los datos se quedan",h:"DROP INDEX no borra datos"},
  {q:"Crea índice <b>idx_players_nickname</b> en <b>players(nickname)</b>. Tipea:",r:"CREATE INDEX idx_players_nickname ON players(nickname)",h:"INDEX nickname",n:1},
  {q:"Crea índice <b>idx_players_guild</b> en <b>players(guild_id)</b>. Tipea:",r:"CREATE INDEX idx_players_guild ON players(guild_id)",h:"INDEX guild_id",n:1},
  {q:"Crea índice <b>idx_assassins_mentor</b> en <b>assassins(mentor_id)</b>. Tipea:",r:"CREATE INDEX idx_assassins_mentor ON assassins(mentor_id)",h:"INDEX mentor",n:1},
  {q:"Crea índice <b>idx_matches_player</b> en <b>matches(player_id)</b>. Tipea:",r:"CREATE INDEX idx_matches_player ON matches(player_id)",h:"INDEX player_id",n:1},
  {q:"Revisa el plan de buscar <b>nickname = 'Kai'</b> en players con EXPLAIN QUERY PLAN. Tipea:",r:"EXPLAIN QUERY PLAN SELECT * FROM players WHERE nickname = 'Kai'",h:"EXPLAIN QUERY PLAN",n:1},
  {q:"Revisa el plan de buscar <b>guild_id = 1</b> en players. Tipea:",r:"EXPLAIN QUERY PLAN SELECT * FROM players WHERE guild_id = 1",h:"EXPLAIN guild",n:1},
  {q:"Crea índice único <b>idx_players_nickname</b> con <b>CREATE UNIQUE INDEX</b> en players(nickname). Tipea:",r:"CREATE UNIQUE INDEX idx_players_nickname ON players(nickname)",h:"UNIQUE INDEX",n:1},
  {q:"Borra el índice <b>idx_players_nickname</b>. Tipea:",r:"DROP INDEX idx_players_nickname",h:"DROP INDEX",n:1},
  {q:"Crea índice compuesto <b>idx_players_guild_level</b> en <b>players(guild_id, level)</b>. Tipea:",r:"CREATE INDEX idx_players_guild_level ON players(guild_id, level)",h:"Índice compuesto",n:2},
  {q:"Crea <b>idx_players_nickname</b> solo si no existe con <b>CREATE INDEX IF NOT EXISTS</b>. Tipea:",r:"CREATE INDEX IF NOT EXISTS idx_players_nickname ON players(nickname)",h:"IF NOT EXISTS",n:2},
  {q:"Revisa el plan del JOIN players p con guilds g por <b>p.guild_id = g.id</b>, muestra p.nickname, g.name. Tipea:",r:"EXPLAIN QUERY PLAN SELECT p.nickname, g.name FROM players p JOIN guilds g ON p.guild_id = g.id",h:"EXPLAIN JOIN",n:2},
  {q:"Crea índice <b>idx_players_level</b> en <b>players(level)</b>. Tipea:",r:"CREATE INDEX idx_players_level ON players(level)",h:"INDEX level",n:2},
  {q:"Revisa el plan de contar por gremio en players GROUP BY guild_id. Tipea:",r:"EXPLAIN QUERY PLAN SELECT guild_id, COUNT(*) FROM players GROUP BY guild_id",h:"EXPLAIN GROUP BY",n:3},
  {q:"Crea índice parcial <b>idx_players_sin_gremio</b> en players(nickname) <b>WHERE guild_id IS NULL</b>. Tipea:",r:"CREATE INDEX idx_players_sin_gremio ON players(nickname) WHERE guild_id IS NULL",h:"Índice parcial",n:3},
  {q:"BOSS: Crea índice compuesto <b>idx_players_guild_level</b> en players(guild_id, level) solo si no existe. Tipea:",r:"CREATE INDEX IF NOT EXISTS idx_players_guild_level ON players(guild_id, level)",h:"BOSS INDEX",n:3}
],
transacciones: [
  {q:"TEORÍA 1/10 - ¿Qué es una transacción?",r:"Un grupo de cambios que se guardan todos o ninguno",h:"Todo o nada"},
  {q:"TEORÍA 2/10 - ¿Qué hace BEGIN?",r:"Empieza la transacción, nada se guarda todavía",h:"BEGIN empieza"},
  {q:"TEORÍA 3/10 - ¿Qué hace COMMIT?",r:"Confirma y guarda todos los cambios",h:"COMMIT guarda"},
  {q:"TEORÍA 4/10 - ¿Qué hace ROLLBACK?",r:"Deshace todo lo de la transacción",h:"ROLLBACK deshace"},
  {q:"TEORÍA 5/10 - Compras un ítem: te cobran y te lo dan. ¿Por qué va en transacción?",r:"Si truena a la mitad, no te quedas sin oro y sin ítem",h:"Mitad no vale"},
  {q:"TEORÍA 6/10 - ¿Cuál es el orden correcto?",r:"BEGIN, cambios, COMMIT",h:"BEGIN cambios COMMIT"},
  {q:"TEORÍA 7/10 - ¿Cuál está CORRECTA pa deshacer?",r:"BEGIN; UPDATE players SET level = 99; ROLLBACK;",h:"ROLLBACK al final"},
  {q:"TEORÍA 8/10 - ¿Cuál está INCORRECTA?",r:"COMMIT; UPDATE players SET level = 99; BEGIN;",h:"Orden al revés"},
  {q:"TEORÍA 9/10 - Sin BEGIN, ¿cada UPDATE se guarda solo?",r:"Sí, cada comando es su propia transacción",h:"Solo se guarda"},
  {q:"TEORÍA 10/10 - ¿Qué hace SAVEPOINT antes;",r:"Marca un checkpoint adentro pa regresar solo hasta ahí",h:"SAVEPOINT checkpoint"},
  {q:"Empieza una transacción. Tipea:",r:"BEGIN",h:"BEGIN",n:1},
  {q:"Confirma la transacción. Tipea:",r:"COMMIT",h:"COMMIT",n:1},
  {q:"Deshace la transacción. Tipea:",r:"ROLLBACK",h:"ROLLBACK",n:1},
  {q:"BEGIN, sube <b>level = level + 1</b> donde id = 1 en players, COMMIT. Tipea todo:",r:"BEGIN; UPDATE players SET level = level + 1 WHERE id = 1; COMMIT",h:"Transacción completa",n:1},
  {q:"BEGIN, pon <b>level = 99</b> a todos en players, ROLLBACK. Tipea todo:",r:"BEGIN; UPDATE players SET level = 99; ROLLBACK",h:"Prueba y deshace",n:1},
  {q:"BEGIN, mete player <b>'Nuevo', 1, 1</b> en nickname, level, guild_id, COMMIT. Tipea todo:",r:"BEGIN; INSERT INTO players (nickname, level, guild_id) VALUES ('Nuevo', 1, 1); COMMIT",h:"INSERT en transacción",n:1},
  {q:"BEGIN, borra de players donde <b>level IS NULL</b>, COMMIT. Tipea todo:",r:"BEGIN; DELETE FROM players WHERE level IS NULL; COMMIT",h:"DELETE en transacción",n:1},
  {q:"Marca checkpoint <b>antes</b> con SAVEPOINT. Tipea:",r:"SAVEPOINT antes",h:"SAVEPOINT",n:1},
  {q:"Regresa al checkpoint <b>antes</b> con ROLLBACK TO. Tipea:",r:"ROLLBACK TO antes",h:"ROLLBACK TO",n:1},
  {q:"BEGIN, resta <b>power = power - 10</b> a warrior id 1, suma <b>power = power + 10</b> a warrior id 2, COMMIT. Tipea todo:",r:"BEGIN; UPDATE warriors SET power = power - 10 WHERE id = 1; UPDATE warriors SET power = power + 10 WHERE id = 2; COMMIT",h:"Transferencia",n:2},
  {q:"BEGIN, mete guild <b>'Dragon'</b> en name, mete player <b>'Kai', 5, 1</b> en nickname, level, guild_id, COMMIT. Tipea todo:",r:"BEGIN; INSERT INTO guilds (name) VALUES ('Dragon'); INSERT INTO players (nickname, level, guild_id) VALUES ('Kai', 5, 1); COMMIT",h:"Dos INSERT",n:2},
  {q:"BEGIN, sube level + 1 a id 1 en players, SAVEPOINT <b>mitad</b>, pon level = 99 a id 2, ROLLBACK TO mitad, COMMIT. Tipea todo:",r:"BEGIN; UPDATE players SET level = level + 1 WHERE id = 1; SAVEPOINT mitad; UPDATE players SET level = 99 WHERE id = 2; ROLLBACK TO mitad; COMMIT",h:"Checkpoint adentro",n:2},
  {q:"Suelta el checkpoint <b>antes</b> con RELEASE. Tipea:",r:"RELEASE antes",h:"RELEASE",n:2},
  {q:"BOSS: BEGIN, resta power - 20 a warrior id 6, SAVEPOINT <b>pago</b>, suma power + 20 a warrior id 1, COMMIT. Tipea todo:",r:"BEGIN; UPDATE warriors SET power = power - 20 WHERE id = 6; SAVEPOINT pago; UPDATE warriors SET power = power + 20 WHERE id = 1; COMMIT",h:"BOSS TRANSACCION",n:3}
],
recursivo: [
  {q:"TEORÍA 1/10 - assassins(id, nickname, level, mentor_id, guild_id). El mentor de Novato es Sombra, y el de Sombra es Maestro. ¿Qué es una jerarquía?",r:"Una cadena donde cada quien apunta a su mentor",h:"Cadena de mentores"},
  {q:"TEORÍA 2/10 - ¿Para qué sirve un CTE recursivo?",r:"Para recorrer la cadena completa, mentor del mentor del mentor",h:"Recorre la cadena"},
  {q:"TEORÍA 3/10 - ¿Cómo empieza un CTE recursivo?",r:"WITH RECURSIVE nombre AS (...)",h:"WITH RECURSIVE"},
  {q:"TEORÍA 4/10 - ¿Qué son las 2 partes de un recursivo?",r:"El inicio y el paso que se repite, pegados con UNION ALL",h:"Inicio UNION ALL paso"},
  {q:"TEORÍA 5/10 - ¿Qué hace la primera parte, el inicio?",r:"Elige dónde empieza la cadena, por ejemplo id = 3",h:"Inicio = punto de partida"},
  {q:"TEORÍA 6/10 - ¿Qué hace la segunda parte, el paso?",r:"Busca al mentor del anterior y se repite hasta que no hay más",h:"Paso se repite"},
  {q:"TEORÍA 7/10 - ¿Cuándo se detiene la recursión?",r:"Cuando mentor_id es NULL",h:"NULL detiene"},
  {q:"TEORÍA 8/10 - ¿Cuál está CORRECTA?",r:"WITH RECURSIVE cadena AS (SELECT id, nickname, mentor_id FROM assassins WHERE id = 3 UNION ALL SELECT a.id, a.nickname, a.mentor_id FROM assassins a JOIN cadena c ON a.id = c.mentor_id) SELECT nickname FROM cadena;",h:"Recursivo completo"},
  {q:"TEORÍA 9/10 - ¿Cuál está INCORRECTA?",r:"WITH cadena AS (SELECT id, nickname, mentor_id FROM assassins WHERE id = 3 UNION ALL SELECT a.id, a.nickname, a.mentor_id FROM assassins a JOIN cadena c ON a.id = c.mentor_id) SELECT nickname FROM cadena;",h:"Falta RECURSIVE"},
  {q:"TEORÍA 10/10 - En el paso, ¿por qué el JOIN es a.id = c.mentor_id?",r:"Porque buscas al assassin cuyo id es el mentor del anterior",h:"id = mentor_id anterior"},
  {q:"Cadena desde <b>id = 3</b>. Muestra <b>nickname</b>. Tipea:",r:"WITH RECURSIVE cadena AS (SELECT id, nickname, mentor_id FROM assassins WHERE id = 3 UNION ALL SELECT a.id, a.nickname, a.mentor_id FROM assassins a JOIN cadena c ON a.id = c.mentor_id) SELECT nickname FROM cadena",h:"Recursivo base",n:1},
  {q:"Cadena desde <b>id = 4</b>. Muestra <b>nickname</b>. Tipea:",r:"WITH RECURSIVE cadena AS (SELECT id, nickname, mentor_id FROM assassins WHERE id = 4 UNION ALL SELECT a.id, a.nickname, a.mentor_id FROM assassins a JOIN cadena c ON a.id = c.mentor_id) SELECT nickname FROM cadena",h:"Recursivo id 4",n:1},
  {q:"Cadena desde <b>id = 3</b> con <b>0 AS nivel</b> y <b>c.nivel + 1</b>. Muestra <b>nickname, nivel</b>. Tipea:",r:"WITH RECURSIVE cadena AS (SELECT id, nickname, mentor_id, 0 AS nivel FROM assassins WHERE id = 3 UNION ALL SELECT a.id, a.nickname, a.mentor_id, c.nivel + 1 FROM assassins a JOIN cadena c ON a.id = c.mentor_id) SELECT nickname, nivel FROM cadena",h:"Recursivo con nivel",n:1},
  {q:"Cadena desde <b>nickname = 'Novato'</b>. Muestra <b>nickname</b>. Tipea:",r:"WITH RECURSIVE cadena AS (SELECT id, nickname, mentor_id FROM assassins WHERE nickname = 'Novato' UNION ALL SELECT a.id, a.nickname, a.mentor_id FROM assassins a JOIN cadena c ON a.id = c.mentor_id) SELECT nickname FROM cadena",h:"Recursivo por nombre",n:1},
  {q:"Cadena desde <b>id = 3</b> con nivel, ORDER BY <b>nivel DESC</b>. Muestra nickname, nivel. Tipea:",r:"WITH RECURSIVE cadena AS (SELECT id, nickname, mentor_id, 0 AS nivel FROM assassins WHERE id = 3 UNION ALL SELECT a.id, a.nickname, a.mentor_id, c.nivel + 1 FROM assassins a JOIN cadena c ON a.id = c.mentor_id) SELECT nickname, nivel FROM cadena ORDER BY nivel DESC",h:"Recursivo ordenado",n:2},
  {q:"Cadena desde <b>id = 3</b> con nivel, solo mentores WHERE <b>nivel > 0</b>. Muestra nickname, nivel. Tipea:",r:"WITH RECURSIVE cadena AS (SELECT id, nickname, mentor_id, 0 AS nivel FROM assassins WHERE id = 3 UNION ALL SELECT a.id, a.nickname, a.mentor_id, c.nivel + 1 FROM assassins a JOIN cadena c ON a.id = c.mentor_id) SELECT nickname, nivel FROM cadena WHERE nivel > 0",h:"Solo mentores",n:2},
  {q:"¿Cuántos hay en la cadena desde <b>id = 3</b>? Muestra <b>COUNT(*) AS total</b>. Tipea:",r:"WITH RECURSIVE cadena AS (SELECT id, nickname, mentor_id FROM assassins WHERE id = 3 UNION ALL SELECT a.id, a.nickname, a.mentor_id FROM assassins a JOIN cadena c ON a.id = c.mentor_id) SELECT COUNT(*) AS total FROM cadena",h:"COUNT cadena",n:2},
  {q:"Cadena desde <b>id = 3</b> con ruta: inicio <b>nickname AS ruta</b>, paso <b>c.ruta || ' -> ' || a.nickname</b>. Muestra ruta. Tipea:",r:"WITH RECURSIVE cadena AS (SELECT id, nickname, mentor_id, nickname AS ruta FROM assassins WHERE id = 3 UNION ALL SELECT a.id, a.nickname, a.mentor_id, c.ruta || ' -> ' || a.nickname FROM assassins a JOIN cadena c ON a.id = c.mentor_id) SELECT ruta FROM cadena",h:"Ruta con ||",n:2},
  {q:"Todos bajo <b>id = 1</b>, al revés: inicio id = 1, paso JOIN <b>a.mentor_id = c.id</b>. Muestra nickname. Tipea:",r:"WITH RECURSIVE cadena AS (SELECT id, nickname, mentor_id FROM assassins WHERE id = 1 UNION ALL SELECT a.id, a.nickname, a.mentor_id FROM assassins a JOIN cadena c ON a.mentor_id = c.id) SELECT nickname FROM cadena",h:"Hacia abajo",n:2},
  {q:"Todos bajo <b>id = 1</b> con nivel, solo alumnos directos WHERE <b>nivel = 1</b>. Muestra nickname, nivel. Tipea:",r:"WITH RECURSIVE cadena AS (SELECT id, nickname, mentor_id, 0 AS nivel FROM assassins WHERE id = 1 UNION ALL SELECT a.id, a.nickname, a.mentor_id, c.nivel + 1 FROM assassins a JOIN cadena c ON a.mentor_id = c.id) SELECT nickname, nivel FROM cadena WHERE nivel = 1",h:"Alumnos directos",n:3},
  {q:"BOSS: Ruta completa desde <b>nickname = 'Novato'</b> con ruta y nivel, ORDER BY nivel DESC LIMIT 1. Muestra ruta, nivel. Tipea:",r:"WITH RECURSIVE cadena AS (SELECT id, nickname, mentor_id, 0 AS nivel, nickname AS ruta FROM assassins WHERE nickname = 'Novato' UNION ALL SELECT a.id, a.nickname, a.mentor_id, c.nivel + 1, c.ruta || ' -> ' || a.nickname FROM assassins a JOIN cadena c ON a.id = c.mentor_id) SELECT ruta, nivel FROM cadena ORDER BY nivel DESC LIMIT 1",h:"BOSS RECURSIVO",n:3}
],
dialecto: [
  {q:"TEORÍA 1/10 - Tu app es SQLite, en trabajo es Postgres o MySQL. ¿Qué es un dialecto?",r:"El mismo SQL con detalles distintos según la base",h:"Dialecto = acento"},
  {q:"TEORÍA 2/10 - En SQLite pegas texto con ||. ¿En MySQL?",r:"Con CONCAT, en MySQL || no pega texto",h:"MySQL CONCAT"},
  {q:"TEORÍA 3/10 - ¿Qué hace ILIKE en Postgres?",r:"Como LIKE pero sin importar mayúsculas",h:"ILIKE ignora mayúsculas"},
  {q:"TEORÍA 4/10 - En SQLite hoy es date('now'). ¿En Postgres?",r:"CURRENT_DATE",h:"Postgres CURRENT_DATE"},
  {q:"TEORÍA 5/10 - En SQL Server, ¿cómo pides los primeros 5?",r:"TOP 5, SQL Server no usa LIMIT",h:"SQL Server TOP"},
  {q:"TEORÍA 6/10 - ¿Qué hace RETURNING id?",r:"Te regresa el id que se acaba de crear en el INSERT",h:"RETURNING regresa id"},
  {q:"TEORÍA 7/10 - ¿Cuál es de Postgres y NO de SQLite?",r:"SELECT * FROM players WHERE nickname ILIKE 'k%';",h:"ILIKE es Postgres"},
  {q:"TEORÍA 8/10 - ¿Cuál es de MySQL y NO de SQLite?",r:"SELECT CONCAT(nickname, ' Nv.', level) FROM players;",h:"CONCAT es MySQL y Postgres"},
  {q:"TEORÍA 9/10 - En Postgres, ¿cómo pides los primeros 5?",r:"LIMIT 5, igual que en SQLite",h:"LIMIT igual"},
  {q:"TEORÍA 10/10 - ¿Qué hace NOW() en Postgres y MySQL?",r:"La fecha y hora de ahorita",h:"NOW() ahorita"},
  {q:"En Postgres, players donde nickname empiece con k sin importar mayúsculas, <b>ILIKE 'k%'</b>. Tipea:",r:"SELECT * FROM players WHERE nickname ILIKE 'k%'",h:"ILIKE",n:1},
  {q:"En MySQL, pega <b>nickname, ' Nv.', level</b> con CONCAT AS ficha de players. Tipea:",r:"SELECT CONCAT(nickname, ' Nv.', level) AS ficha FROM players",h:"CONCAT MySQL",n:1},
  {q:"En Postgres, muestra la fecha de hoy con <b>CURRENT_DATE</b>. Tipea:",r:"SELECT CURRENT_DATE",h:"CURRENT_DATE",n:1},
  {q:"En Postgres y MySQL, fecha y hora de ahorita con <b>NOW()</b>. Tipea:",r:"SELECT NOW()",h:"NOW()",n:1},
  {q:"En SQL Server, primeros 5 players con <b>TOP 5</b>. Tipea:",r:"SELECT TOP 5 * FROM players",h:"TOP 5",n:1},
  {q:"En Postgres, mete player <b>'Nuevo', 1</b> en nickname, level, <b>RETURNING id</b>. Tipea:",r:"INSERT INTO players (nickname, level) VALUES ('Nuevo', 1) RETURNING id",h:"RETURNING",n:1},
  {q:"En Postgres, nickname, level de players ORDER BY level DESC LIMIT 5. Tipea:",r:"SELECT nickname, level FROM players ORDER BY level DESC LIMIT 5",h:"LIMIT Postgres",n:1},
  {q:"En SQLite, saca el año de created_at con <b>strftime('%Y', created_at) AS ano</b> de players. Tipea:",r:"SELECT strftime('%Y', created_at) AS ano FROM players",h:"strftime SQLite",n:1},
  {q:"En Postgres, saca el año de created_at con <b>EXTRACT(YEAR FROM created_at) AS ano</b> de players. Tipea:",r:"SELECT EXTRACT(YEAR FROM created_at) AS ano FROM players",h:"EXTRACT Postgres",n:1},
  {q:"En MySQL, saca el año de created_at con <b>YEAR(created_at) AS ano</b> de players. Tipea:",r:"SELECT YEAR(created_at) AS ano FROM players",h:"YEAR MySQL",n:1},
  {q:"En Postgres, convierte level a texto con <b>level::text AS nivel_txt</b> de players. Tipea:",r:"SELECT level::text AS nivel_txt FROM players",h:"::text",n:1},
  {q:"En SQLite, convierte level a texto con <b>CAST(level AS TEXT) AS nivel_txt</b> de players. Tipea:",r:"SELECT CAST(level AS TEXT) AS nivel_txt FROM players",h:"CAST SQLite",n:1},
  {q:"En Postgres, pega nickname y level con <b>||</b> AS ficha de players. Tipea:",r:"SELECT nickname || ' Nv.' || level AS ficha FROM players",h:"|| en Postgres",n:2},
  {q:"En Postgres, assassins donde nickname ILIKE '%a%' ORDER BY level DESC. Tipea:",r:"SELECT * FROM assassins WHERE nickname ILIKE '%a%' ORDER BY level DESC",h:"ILIKE con ORDER",n:2},
  {q:"En MySQL, pega name y id de guilds con CONCAT(name, ' #', id) AS ficha. Tipea:",r:"SELECT CONCAT(name, ' #', id) AS ficha FROM guilds",h:"CONCAT guilds",n:2},
  {q:"En SQL Server, SELECT TOP 5 nickname, power FROM warriors ORDER BY power DESC. Tipea:",r:"SELECT TOP 5 nickname, power FROM warriors ORDER BY power DESC",h:"TOP con ORDER",n:2},
  {q:"En Postgres, días desde created_at con <b>CURRENT_DATE - created_at AS dias</b> de players. Tipea:",r:"SELECT nickname, CURRENT_DATE - created_at AS dias FROM players",h:"Resta fechas",n:2},
  {q:"En SQLite, días desde created_at con <b>julianday('now') - julianday(created_at) AS dias</b> de players. Tipea:",r:"SELECT nickname, julianday('now') - julianday(created_at) AS dias FROM players",h:"julianday SQLite",n:2},
  {q:"En MySQL, días desde created_at con <b>DATEDIFF(NOW(), created_at) AS dias</b> de players. Tipea:",r:"SELECT nickname, DATEDIFF(NOW(), created_at) AS dias FROM players",h:"DATEDIFF MySQL",n:2},
  {q:"En Postgres, redondea la mitad con <b>ROUND((level / 2.0)::numeric, 0) AS mitad</b> de players. Tipea:",r:"SELECT ROUND((level / 2.0)::numeric, 0) AS mitad FROM players",h:"::numeric pa ROUND",n:2},
  {q:"En SQLite, redondea la mitad con <b>ROUND(level / 2.0, 0) AS mitad</b> de players. Tipea:",r:"SELECT ROUND(level / 2.0, 0) AS mitad FROM players",h:"ROUND SQLite",n:2},
  {q:"En Postgres, cuenta pros con <b>COUNT(*) FILTER (WHERE level > 15) AS pros</b> de players. Tipea:",r:"SELECT COUNT(*) FILTER (WHERE level > 15) AS pros FROM players",h:"FILTER Postgres",n:2},
  {q:"En SQLite, cuenta pros con <b>COUNT(CASE WHEN level > 15 THEN 1 END) AS pros</b> de players. Tipea:",r:"SELECT COUNT(CASE WHEN level > 15 THEN 1 END) AS pros FROM players",h:"COUNT CASE SQLite",n:2},
  {q:"En SQLite, etiqueta con <b>IIF(level > 15, 'PRO', 'NOVATO') AS rango</b> de players. Tipea:",r:"SELECT nickname, IIF(level > 15, 'PRO', 'NOVATO') AS rango FROM players",h:"IIF SQLite",n:2},
  {q:"En MySQL, etiqueta con <b>IF(level > 15, 'PRO', 'NOVATO') AS rango</b> de players. Tipea:",r:"SELECT nickname, IF(level > 15, 'PRO', 'NOVATO') AS rango FROM players",h:"IF MySQL",n:2},
  {q:"En Postgres, busca la posición de la a con <b>POSITION('a' IN nickname) AS pos</b> de players. Tipea:",r:"SELECT nickname, POSITION('a' IN nickname) AS pos FROM players",h:"POSITION Postgres",n:2},
  {q:"En SQLite, busca la posición de la a con <b>INSTR(nickname, 'a') AS pos</b> de players. Tipea:",r:"SELECT nickname, INSTR(nickname, 'a') AS pos FROM players",h:"INSTR SQLite",n:2},
  {q:"En Postgres, crea guilds con <b>id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, name TEXT</b>. Tipea:",r:"CREATE TABLE guilds (id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, name TEXT)",h:"IDENTITY Postgres",n:3},
  {q:"En SQLite, crea guilds con <b>id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT</b>. Tipea:",r:"CREATE TABLE guilds (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT)",h:"AUTOINCREMENT SQLite",n:3},
  {q:"En MySQL, crea guilds con <b>id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(50)</b>. Tipea:",r:"CREATE TABLE guilds (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(50))",h:"AUTO_INCREMENT MySQL",n:3},
  {q:"En Postgres, guild_id, COUNT(*) AS total de warriors GROUP BY guild_id HAVING <b>COUNT(*) > 1</b>, sin usar el alias. Tipea:",r:"SELECT guild_id, COUNT(*) AS total FROM warriors GROUP BY guild_id HAVING COUNT(*) > 1",h:"Repite agregado",n:3},
  {q:"En Postgres, players con números en el nickname usando <b>nickname ~ '[0-9]'</b>. Tipea:",r:"SELECT * FROM players WHERE nickname ~ '[0-9]'",h:"Regex Postgres",n:3},
  {q:"En Postgres, una fila por guild_id con <b>DISTINCT ON (guild_id) guild_id, nickname</b> de players ORDER BY guild_id, level DESC. Tipea:",r:"SELECT DISTINCT ON (guild_id) guild_id, nickname FROM players ORDER BY guild_id, level DESC",h:"DISTINCT ON",n:3},
  {q:"En Postgres, mete guild <b>id 1, name 'Nova'</b> con <b>ON CONFLICT (id) DO NOTHING</b>. Tipea:",r:"INSERT INTO guilds (id, name) VALUES (1, 'Nova') ON CONFLICT (id) DO NOTHING",h:"ON CONFLICT",n:3},
  {q:"En MySQL, mete guild <b>id 1, name 'Nova'</b> con <b>ON DUPLICATE KEY UPDATE name = 'Nova'</b>. Tipea:",r:"INSERT INTO guilds (id, name) VALUES (1, 'Nova') ON DUPLICATE KEY UPDATE name = 'Nova'",h:"ON DUPLICATE MySQL",n:3},
  {q:"En Postgres, mes de fecha con <b>EXTRACT(MONTH FROM fecha) = 1</b> en matches. Tipea:",r:"SELECT * FROM matches WHERE EXTRACT(MONTH FROM fecha) = 1",h:"EXTRACT MONTH",n:3},
  {q:"En MySQL, mes de fecha con <b>MONTH(fecha) = 1</b> en matches. Tipea:",r:"SELECT * FROM matches WHERE MONTH(fecha) = 1",h:"MONTH MySQL",n:3},
  {q:"En Postgres, año-mes con <b>TO_CHAR(created_at, 'YYYY-MM') AS ano_mes</b> de players. Tipea:",r:"SELECT nickname, TO_CHAR(created_at, 'YYYY-MM') AS ano_mes FROM players",h:"TO_CHAR",n:3},
  {q:"En MySQL, año-mes con <b>DATE_FORMAT(created_at, '%Y-%m') AS ano_mes</b> de players. Tipea:",r:"SELECT nickname, DATE_FORMAT(created_at, '%Y-%m') AS ano_mes FROM players",h:"DATE_FORMAT MySQL",n:3},
  {q:"BOSS: En Postgres, nickname, level de players donde nickname ILIKE 'k%' ORDER BY level DESC LIMIT 5. Tipea:",r:"SELECT nickname, level FROM players WHERE nickname ILIKE 'k%' ORDER BY level DESC LIMIT 5",h:"BOSS DIALECTO",n:3}
],
proyecto: [
  {q:"TEORÍA 1/10 - Tablas: players(id, nickname, level, guild_id, referido_id, created_at), warriors(id, nickname, level, power, guild_id), assassins(id, nickname, level, mentor_id, guild_id), champions(id, nickname, level), gods(id, nickname, level), guilds(id, name), matches(id, player_id, score, fecha). Orden correcto de una consulta:",r:"SELECT - FROM - JOIN - WHERE - GROUP BY - HAVING - ORDER BY - LIMIT",h:"El orden importa"},
  {q:"TEORÍA 2/10 - ¿WHERE o HAVING para filtrar COUNT(*) > 2?",r:"HAVING, porque WHERE no ve agregados",h:"HAVING agregados"},
  {q:"TEORÍA 3/10 - ¿LEFT JOIN o INNER JOIN para los sin gremio?",r:"LEFT JOIN y luego WHERE guilds.id IS NULL",h:"LEFT + IS NULL"},
  {q:"TEORÍA 4/10 - ¿Cómo sacas el top 1 por gremio?",r:"CTE con ROW_NUMBER PARTITION BY guild_id y WHERE rn = 1",h:"Top 1 por grupo"},
  {q:"TEORÍA 5/10 - ¿Cómo limpias ' Nuevo ' para buscarlo?",r:"LOWER(TRIM(nickname)) = 'nuevo'",h:"LOWER + TRIM"},
  {q:"TEORÍA 6/10 - ¿Cuál está CORRECTA?",r:"SELECT guild_id, COUNT(*) AS total FROM players GROUP BY guild_id HAVING COUNT(*) > 2 ORDER BY total DESC;",h:"GROUP + HAVING + ORDER"},
  {q:"TEORÍA 7/10 - ¿Cuál está INCORRECTA?",r:"SELECT guild_id, COUNT(*) AS total FROM players WHERE COUNT(*) > 2 GROUP BY guild_id;",h:"COUNT en WHERE no va"},
  {q:"TEORÍA 8/10 - ¿Cuál está CORRECTA para inactivos?",r:"SELECT * FROM players WHERE NOT EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id);",h:"NOT EXISTS"},
  {q:{sqlite:"TEORÍA 9/10 - ¿Cuál está CORRECTA con días?",
      postgres:"TEORÍA 9/10 - ¿Cuál está CORRECTA con días en Postgres?"},
   r:{sqlite:"SELECT nickname, CAST(julianday('now') - julianday(created_at) AS INTEGER) AS dias FROM players;",
      postgres:"SELECT nickname, CURRENT_DATE - created_at AS dias FROM players;"},
   h:{sqlite:"JULIANDAY + CAST", postgres:"Resta fechas"},},
  {q:"TEORÍA 10/10 - ¿Cuál está INCORRECTA?",r:"DELETE FROM players;",h:"DELETE sin WHERE borra todo"},
  {q:"Muestra <b>players.nickname, guilds.name</b>. INNER JOIN pegando <b>players.guild_id = guilds.id</b> donde <b>players.level > 15</b> ORDER BY <b>players.level DESC</b>. Tipea:",r:"SELECT players.nickname, guilds.name FROM players INNER JOIN guilds ON players.guild_id = guilds.id WHERE players.level > 15 ORDER BY players.level DESC",h:"JOIN final",n:1},
  {q:"Muestra <b>players.nickname, COALESCE(guilds.name, 'SIN GREMIO') AS gremio</b>. LEFT JOIN pegando <b>players.guild_id = guilds.id</b>. Tipea:",r:"SELECT players.nickname, COALESCE(guilds.name, 'SIN GREMIO') AS gremio FROM players LEFT JOIN guilds ON players.guild_id = guilds.id",h:"LEFT + COALESCE",n:1},
  {q:"Muestra <b>a.nickname AS assassin, COALESCE(b.nickname, 'SIN MENTOR') AS mentor</b>. assassins a LEFT JOIN assassins b pegando <b>a.mentor_id = b.id</b>. Tipea:",r:"SELECT a.nickname AS assassin, COALESCE(b.nickname, 'SIN MENTOR') AS mentor FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id",h:"AUTOJOIN final",n:1},
  {q:"Muestra <b>nickname, level</b> de gods UNION ALL <b>nickname, level</b> de champions ORDER BY <b>level DESC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT nickname, level FROM gods UNION ALL SELECT nickname, level FROM champions ORDER BY level DESC LIMIT 5",h:"UNION final",n:1},
  {q:"Muestra * de players donde <b>level > (SELECT AVG(level) FROM players)</b> ORDER BY <b>level DESC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT * FROM players WHERE level > (SELECT AVG(level) FROM players) ORDER BY level DESC LIMIT 5",h:"Subquery final",n:1},
  {q:"Muestra * de players donde NOT EXISTS <b>(SELECT 1 FROM matches WHERE matches.player_id = players.id)</b>. Tipea:",r:"SELECT * FROM players WHERE NOT EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id)",h:"EXISTS final",n:1},
  {q:"Muestra <b>nickname, CASE WHEN level >= 20 THEN 'MAX' WHEN level >= 10 THEN 'MEDIO' ELSE 'BAJO' END AS rango</b> de players ORDER BY <b>level DESC</b>. Tipea:",r:"SELECT nickname, CASE WHEN level >= 20 THEN 'MAX' WHEN level >= 10 THEN 'MEDIO' ELSE 'BAJO' END AS rango FROM players ORDER BY level DESC",h:"CASE final",n:1},
  {q:{sqlite:"Muestra <b>nickname, CAST(julianday('now') - julianday(created_at) AS INTEGER) AS dias</b> de players ORDER BY <b>dias DESC</b> LIMIT <b>5</b>. Tipea:",
      postgres:"Muestra <b>nickname, CURRENT_DATE - created_at AS dias</b> de players ORDER BY <b>dias DESC</b> LIMIT <b>5</b>. Tipea:"},
   r:{sqlite:"SELECT nickname, CAST(julianday('now') - julianday(created_at) AS INTEGER) AS dias FROM players ORDER BY dias DESC LIMIT 5",
      postgres:"SELECT nickname, CURRENT_DATE - created_at AS dias FROM players ORDER BY dias DESC LIMIT 5"},
   h:{sqlite:"JULIANDAY final", postgres:"Resta fechas final"},n:1},
  {q:"Inserta en players <b>nickname, level, guild_id</b> valores <b>'Campeon', 30, 1</b>. Tipea:",r:"INSERT INTO players (nickname, level, guild_id) VALUES ('Campeon', 30, 1)",h:"INSERT final",n:1},
  {q:"Inserta en assassins <b>nickname, level, mentor_id</b> valores <b>'Novato', 1, 1</b>. Tipea:",r:"INSERT INTO assassins (nickname, level, mentor_id) VALUES ('Novato', 1, 1)",h:"INSERT assassins",n:1},
  {q:"Cambia <b>level = level + 1</b> en players donde <b>guild_id = 1 AND level < 30</b>. Tipea:",r:"UPDATE players SET level = level + 1 WHERE guild_id = 1 AND level < 30",h:"UPDATE final",n:1},
  {q:"Borra players donde <b>nickname IS NULL OR TRIM(nickname) = ''</b>. Tipea:",r:"DELETE FROM players WHERE nickname IS NULL OR TRIM(nickname) = ''",h:"DELETE final",n:1},
  {q:"Muestra <b>guild_id, COUNT(*) AS total, AVG(level) AS prom</b> de players GROUP BY <b>guild_id</b> HAVING <b>COUNT(*) > 2</b> ORDER BY <b>prom DESC</b>. Tipea:",r:"SELECT guild_id, COUNT(*) AS total, AVG(level) AS prom FROM players GROUP BY guild_id HAVING COUNT(*) > 2 ORDER BY prom DESC",h:"GROUP final",n:2},
  {q:"Muestra <b>LOWER(TRIM(nickname)) AS limpio, COUNT(*) AS total</b> de players GROUP BY <b>limpio</b> HAVING <b>COUNT(*) > 1</b>. Tipea:",r:"SELECT LOWER(TRIM(nickname)) AS limpio, COUNT(*) AS total FROM players GROUP BY limpio HAVING COUNT(*) > 1",h:"Sucio final",n:2},
  {q:"Muestra <b>player_id, SUM(score) AS total, COUNT(*) AS partidas</b> de matches GROUP BY <b>player_id</b> ORDER BY <b>total DESC</b> LIMIT <b>5</b>. Tipea:",r:"SELECT player_id, SUM(score) AS total, COUNT(*) AS partidas FROM matches GROUP BY player_id ORDER BY total DESC LIMIT 5",h:"Matches final",n:2},
  {q:"Muestra <b>players.nickname, SUM(matches.score) AS total</b>. INNER JOIN matches pegando <b>matches.player_id = players.id</b> GROUP BY <b>players.nickname</b> ORDER BY <b>total DESC</b>. Tipea:",r:"SELECT players.nickname, SUM(matches.score) AS total FROM players INNER JOIN matches ON matches.player_id = players.id GROUP BY players.nickname ORDER BY total DESC",h:"JOIN + GROUP",n:2},
  {q:"Muestra <b>guilds.name, COUNT(players.id) AS miembros</b>. LEFT JOIN players pegando <b>players.guild_id = guilds.id</b> GROUP BY <b>guilds.name</b> ORDER BY <b>miembros DESC</b>. Tipea:",r:"SELECT guilds.name, COUNT(players.id) AS miembros FROM guilds LEFT JOIN players ON players.guild_id = guilds.id GROUP BY guilds.name ORDER BY miembros DESC",h:"LEFT + GROUP",n:2},
  {q:"Muestra <b>nickname, UPPER(TRIM(nickname)) AS alias, LENGTH(TRIM(nickname)) AS largo</b> de assassins donde <b>level > 15</b>. Tipea:",r:"SELECT nickname, UPPER(TRIM(nickname)) AS alias, LENGTH(TRIM(nickname)) AS largo FROM assassins WHERE level > 15",h:"Texto final",n:2},
  {q:{sqlite:"Muestra <b>COUNT(*) AS total, SUM(CASE WHEN level > 15 THEN 1 ELSE 0 END) AS pros</b> de players. Tipea:",
      postgres:"Muestra <b>COUNT(*) AS total, COUNT(*) FILTER (WHERE level > 15) AS pros</b> de players. Tipea:"},
   r:{sqlite:"SELECT COUNT(*) AS total, SUM(CASE WHEN level > 15 THEN 1 ELSE 0 END) AS pros FROM players",
      postgres:"SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE level > 15) AS pros FROM players"},
   h:{sqlite:"CASE conteo", postgres:"FILTER conteo"},n:2},
  {q:"Muestra <b>a.nickname AS mentor, COUNT(*) AS alumnos</b>. assassins a INNER JOIN assassins b pegando <b>b.mentor_id = a.id</b> GROUP BY <b>a.nickname</b> ORDER BY <b>alumnos DESC</b>. Tipea:",r:"SELECT a.nickname AS mentor, COUNT(*) AS alumnos FROM assassins a INNER JOIN assassins b ON b.mentor_id = a.id GROUP BY a.nickname ORDER BY alumnos DESC",h:"AUTOJOIN + GROUP",n:2},
  {q:"Muestra * de matches donde <b>fecha >= '2024-01-01' AND score > 100</b> ORDER BY <b>score DESC</b> LIMIT <b>10</b>. Tipea:",r:"SELECT * FROM matches WHERE fecha >= '2024-01-01' AND score > 100 ORDER BY score DESC LIMIT 10",h:"Fechas final",n:2},
  {q:{sqlite:"Muestra <b>strftime('%Y-%m', fecha) AS mes, COUNT(*) AS total</b> de matches GROUP BY <b>mes</b> ORDER BY <b>mes ASC</b>. Tipea:",
      postgres:"Muestra <b>TO_CHAR(fecha, 'YYYY-MM') AS mes, COUNT(*) AS total</b> de matches GROUP BY <b>mes</b> ORDER BY <b>mes ASC</b>. Tipea:"},
   r:{sqlite:"SELECT strftime('%Y-%m', fecha) AS mes, COUNT(*) AS total FROM matches GROUP BY mes ORDER BY mes ASC",
      postgres:"SELECT TO_CHAR(fecha, 'YYYY-MM') AS mes, COUNT(*) AS total FROM matches GROUP BY mes ORDER BY mes ASC"},
   h:{sqlite:"strftime final", postgres:"TO_CHAR final"},n:2},
  {q:"Cambia <b>nickname = LOWER(TRIM(nickname))</b> en assassins donde <b>nickname IS NOT NULL</b>. Tipea:",r:"UPDATE assassins SET nickname = LOWER(TRIM(nickname)) WHERE nickname IS NOT NULL",h:"UPDATE limpio",n:2},
  {q:"Borra guilds donde NOT EXISTS <b>(SELECT 1 FROM players WHERE players.guild_id = guilds.id)</b>. Tipea:",r:"DELETE FROM guilds WHERE NOT EXISTS (SELECT 1 FROM players WHERE players.guild_id = guilds.id)",h:"DELETE EXISTS",n:2},
  {q:{sqlite:"Muestra <b>nickname || ' Nv.' || CAST(COALESCE(level, 1) AS TEXT) AS ficha</b> de champions ORDER BY <b>level DESC</b>. Tipea:",
      postgres:"Muestra <b>nickname || ' Nv.' || COALESCE(level, 1)::text AS ficha</b> de champions ORDER BY <b>level DESC</b>. Tipea:"},
   r:{sqlite:"SELECT nickname || ' Nv.' || CAST(COALESCE(level, 1) AS TEXT) AS ficha FROM champions ORDER BY level DESC",
      postgres:"SELECT nickname || ' Nv.' || COALESCE(level, 1)::text AS ficha FROM champions ORDER BY level DESC"},
   h:{sqlite:"CAST final", postgres:"::text final"},n:2},
  {q:"Muestra <b>nickname, level, RANK() OVER (ORDER BY level DESC) AS puesto</b> de players LIMIT <b>10</b>. Tipea:",r:"SELECT nickname, level, RANK() OVER (ORDER BY level DESC) AS puesto FROM players LIMIT 10",h:"RANK final",n:2},
  {q:"Muestra * de warriors donde <b>power > (SELECT AVG(power) FROM warriors) AND guild_id IS NOT NULL</b>. Tipea:",r:"SELECT * FROM warriors WHERE power > (SELECT AVG(power) FROM warriors) AND guild_id IS NOT NULL",h:"Subquery warriors",n:2},
  {q:"Muestra <b>guild_id, AVG(power) AS prom</b> de warriors GROUP BY <b>guild_id</b> HAVING <b>AVG(power) > 50</b>. Tipea:",r:"SELECT guild_id, AVG(power) AS prom FROM warriors GROUP BY guild_id HAVING AVG(power) > 50",h:"HAVING final",n:2},
  {q:"Muestra <b>nickname, CASE WHEN EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id) THEN 'ACTIVO' ELSE 'INACTIVO' END AS estado</b> de players. Tipea:",r:"SELECT nickname, CASE WHEN EXISTS (SELECT 1 FROM matches WHERE matches.player_id = players.id) THEN 'ACTIVO' ELSE 'INACTIVO' END AS estado FROM players",h:"CASE EXISTS",n:2},
  {q:"Muestra <b>players.nickname, guilds.name, players.level</b>. LEFT JOIN pegando <b>players.guild_id = guilds.id</b> donde <b>players.level BETWEEN 10 AND 20</b> ORDER BY <b>players.level DESC</b>. Tipea:",r:"SELECT players.nickname, guilds.name, players.level FROM players LEFT JOIN guilds ON players.guild_id = guilds.id WHERE players.level BETWEEN 10 AND 20 ORDER BY players.level DESC",h:"BETWEEN final",n:2},
  {q:{sqlite:"Muestra * de players donde <b>LOWER(nickname) LIKE 'n%' AND level > 10</b>. Tipea:",
      postgres:"Muestra * de players donde <b>nickname ILIKE 'n%' AND level > 10</b>. Tipea:"},
   r:{sqlite:"SELECT * FROM players WHERE LOWER(nickname) LIKE 'n%' AND level > 10",
      postgres:"SELECT * FROM players WHERE nickname ILIKE 'n%' AND level > 10"},
   h:{sqlite:"LIKE final", postgres:"ILIKE final"},n:2},
  {q:"Muestra <b>mentor_id, COUNT(*) AS alumnos, AVG(level) AS prom</b> de assassins donde <b>mentor_id IS NOT NULL</b> GROUP BY <b>mentor_id</b> HAVING <b>COUNT(*) >= 2</b>. Tipea:",r:"SELECT mentor_id, COUNT(*) AS alumnos, AVG(level) AS prom FROM assassins WHERE mentor_id IS NOT NULL GROUP BY mentor_id HAVING COUNT(*) >= 2",h:"Mentor grupo",n:2},
  {q:"Cambia <b>level = level + 5, guild_id = 1</b> en players donde <b>id = 1</b>. Tipea:",r:"UPDATE players SET level = level + 5, guild_id = 1 WHERE id = 1",h:"UPDATE 2 columnas",n:2},
  {q:"Muestra <b>nickname, level - (SELECT AVG(level) FROM players) AS diferencia</b> de players ORDER BY <b>diferencia DESC</b>. Tipea:",r:"SELECT nickname, level - (SELECT AVG(level) FROM players) AS diferencia FROM players ORDER BY diferencia DESC",h:"Diferencia final",n:2},
  {q:"Muestra * de assassins donde <b>mentor_id = (SELECT MIN(id) FROM assassins)</b> ORDER BY <b>level DESC</b>. Tipea:",r:"SELECT * FROM assassins WHERE mentor_id = (SELECT MIN(id) FROM assassins) ORDER BY level DESC",h:"Subquery mentor",n:2},
  {q:"CTE <b>ranked</b> con <b>nickname, guild_id, level, ROW_NUMBER() OVER (PARTITION BY guild_id ORDER BY level DESC) AS rn</b> de players, luego muestra * de ranked donde <b>rn = 1</b>. Tipea:",r:"WITH ranked AS (SELECT nickname, guild_id, level, ROW_NUMBER() OVER (PARTITION BY guild_id ORDER BY level DESC) AS rn FROM players) SELECT * FROM ranked WHERE rn = 1",h:"CTE final",n:3},
  {q:"CTE <b>resumen</b> con <b>player_id, SUM(score) AS total</b> de matches GROUP BY <b>player_id</b>, luego muestra <b>players.nickname, resumen.total</b> de resumen INNER JOIN players pegando <b>players.id = resumen.player_id</b> ORDER BY <b>resumen.total DESC</b> LIMIT <b>5</b>. Tipea:",r:"WITH resumen AS (SELECT player_id, SUM(score) AS total FROM matches GROUP BY player_id) SELECT players.nickname, resumen.total FROM resumen INNER JOIN players ON players.id = resumen.player_id ORDER BY resumen.total DESC LIMIT 5",h:"CTE + JOIN",n:3},
  {q:"CTE <b>todos</b> con <b>nickname, level</b> de gods UNION ALL <b>nickname, level</b> de champions UNION ALL <b>nickname, level</b> de players, luego muestra * de todos ORDER BY <b>level DESC</b> LIMIT <b>10</b>. Tipea:",r:"WITH todos AS (SELECT nickname, level FROM gods UNION ALL SELECT nickname, level FROM champions UNION ALL SELECT nickname, level FROM players) SELECT * FROM todos ORDER BY level DESC LIMIT 10",h:"UNION triple",n:3},
  {q:"CTE <b>ranked</b> con <b>a.nickname AS assassin, b.nickname AS mentor, a.level, ROW_NUMBER() OVER (PARTITION BY a.mentor_id ORDER BY a.level DESC) AS rn</b> assassins a LEFT JOIN assassins b pegando <b>a.mentor_id = b.id</b>, luego muestra * de ranked donde <b>rn = 1</b> ORDER BY <b>level DESC</b>. Tipea:",r:"WITH ranked AS (SELECT a.nickname AS assassin, b.nickname AS mentor, a.level, ROW_NUMBER() OVER (PARTITION BY a.mentor_id ORDER BY a.level DESC) AS rn FROM assassins a LEFT JOIN assassins b ON a.mentor_id = b.id) SELECT * FROM ranked WHERE rn = 1 ORDER BY level DESC",h:"AUTOJOIN window final",n:3},
  {q:"BOSS FINAL: CTE <b>resumen</b> con <b>player_id, SUM(score) AS total</b> de matches GROUP BY <b>player_id</b>, CTE <b>ranked</b> con <b>players.nickname, guilds.name AS gremio, resumen.total, ROW_NUMBER() OVER (PARTITION BY players.guild_id ORDER BY resumen.total DESC) AS rn</b> de players INNER JOIN resumen pegando <b>resumen.player_id = players.id</b> LEFT JOIN guilds pegando <b>players.guild_id = guilds.id</b>, luego muestra <b>nickname, gremio, total</b> de ranked donde <b>rn = 1</b> ORDER BY <b>total DESC</b>. Tipea:",r:"WITH resumen AS (SELECT player_id, SUM(score) AS total FROM matches GROUP BY player_id), ranked AS (SELECT players.nickname, guilds.name AS gremio, resumen.total, ROW_NUMBER() OVER (PARTITION BY players.guild_id ORDER BY resumen.total DESC) AS rn FROM players INNER JOIN resumen ON resumen.player_id = players.id LEFT JOIN guilds ON players.guild_id = guilds.id) SELECT nickname, gremio, total FROM ranked WHERE rn = 1 ORDER BY total DESC",h:"BOSS FINAL",n:3}
],
};
// ===== TABLAS - una sola definicion pa los dos motores =====
var TABLAS = [
  { nombre:'guilds',
    columnas:[['id','id'],['name','TEXT']],
    filas:[[1,'Nova'],[2,'Rex'],[3,'Kai'],[4,'Dragon'],[5,'Vacio'],[6,'Nova']] },
  { nombre:'players',
    columnas:[['id','id'],['nickname','TEXT'],['level','INTEGER'],['guild','TEXT'],['guild_id','INTEGER'],['referido_id','INTEGER'],['created_at','fecha']],
    filas:[
      [1,'Nuevo',20,'Nova',1,null,'2024-01-01'],[2,'Pro',15,null,null,1,'2024-02-01'],
      [3,'Kai',8,'Kai',3,1,'2024-03-01'],[4,'Luna',22,'Nova',1,1,'2024-01-15'],
      [5,'Max',null,null,null,null,null],[6,'Zoe',12,'Rex',2,4,'2024-04-01'],
      [7,null,5,'Nova',1,null,'2024-05-01'],[8,'Ana',18,'Nova',1,4,'2023-12-01'],
      [9,'Ivan',20,'Nova',1,1,'2024-06-01'],[10,'Mia',14,'Rex',2,4,'2024-06-15'],
      [11,'Leo',14,'Rex',2,6,'2024-07-01'],[12,'Sara',25,'Kai',3,null,'2024-07-15'],
      [13,'Omar',11,'Kai',3,3,'2024-08-01'],[14,'Nina',16,'Dragon',4,8,'2024-08-15'],
      [15,'Hugo',7,'Dragon',4,null,'2024-09-01'],[16,'Eva',21,null,null,2,'2024-09-15'],
      [17,'Nova',20,'Nova',1,1,'2024-10-01'],[18,'Rex',20,'Rex',2,6,'2024-10-15'],
      [19,' luna ',22,'Nova',1,4,'2024-11-01'],[20,'Luna',22,'Nova',1,4,'2024-11-15']
    ] },
  { nombre:'matches',
    columnas:[['id','id'],['player_id','INTEGER'],['score','INTEGER'],['fecha','fecha']],
    filas:[
      [1,1,100,'2024-01-15'],[2,1,200,'2024-02-15'],[3,3,80,'2024-03-15'],
      [4,4,200,'2024-01-20'],[5,6,90,'2024-04-20'],[6,1,150,'2024-03-01'],
      [7,1,120,'2024-04-01'],[8,4,180,'2024-02-20'],[9,4,160,'2024-03-20'],
      [10,6,110,'2024-05-20'],[11,6,130,'2024-06-20'],[12,3,95,'2024-04-15'],
      [13,3,105,'2024-05-15'],[14,8,140,'2024-01-10'],[15,8,170,'2024-02-10'],
      [16,9,60,'2024-06-10'],[17,10,75,'2024-06-25'],[18,2,85,'2024-03-10'],
      [19,12,190,'2024-07-20'],[20,12,175,'2024-08-20']
    ] },
  { nombre:'warriors',
    columnas:[['id','id'],['nickname','TEXT'],['level','INTEGER'],['power','INTEGER'],['guild','TEXT'],['guild_id','INTEGER']],
    filas:[
      [1,'Tanque',10,80,'Nova',1],[2,'Rex',15,80,'Rex',2],[3,'Kai',8,40,'Kai',3],
      [4,'Luna',22,110,'Nova',1],[5,'Max',5,null,null,null],[6,'Boss',20,100,null,null],
      [7,'Aria',18,90,'Nova',1],[8,'Bruno',12,70,'Rex',2],[9,'Ciro',9,55,'Kai',3],
      [10,'Duna',16,85,'Dragon',4],[11,'Enzo',14,65,'Dragon',4],[12,'Fara',20,95,'Rex',2]
    ] },
  { nombre:'assassins',
    columnas:[['id','id'],['nickname','TEXT'],['level','INTEGER'],['mentor_id','INTEGER'],['guild','TEXT'],['guild_id','INTEGER']],
    filas:[
      [1,'Maestro',30,null,'Nova',1],[2,'Sombra',18,1,'Nova',1],[3,'Novato',5,1,null,null],
      [4,'Ghost',15,1,'Rex',2],[5,'Kira',12,1,'Nova',1],[6,'Ryo',20,4,'Rex',2],
      [7,'Yuna',9,4,null,null],[8,'Sable',17,1,'Kai',3],[9,'Nova',20,4,'Rex',2],
      [10,'Ana',18,2,'Nova',1]
    ] },
  { nombre:'gods',
    columnas:[['id','id'],['nickname','TEXT'],['level','INTEGER']],
    filas:[[1,'Zeus',99],[2,'Hades',95],[3,'Nuevo',50],[4,'Atenea',99],[5,'Ares',95],[6,'Luna',50]] },
  { nombre:'champions',
    columnas:[['id','id'],['nickname','TEXT'],['level','INTEGER']],
    filas:[[1,'Campeon',30],[2,'Leyenda',25],[3,'Nuevo',20],[4,'Luna',22],[5,'Kai',25],[6,'Zoe',25],[7,'Ana',20]] }
];
// Tipo de columna segun dialecto
function tipoColumna(tipo, dialecto){
  if(tipo === 'id')
    return dialecto === 'postgres'
      ? 'INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY'
      : 'INTEGER PRIMARY KEY';
  if(tipo === 'fecha')
    return dialecto === 'postgres' ? 'DATE' : 'TEXT';
  return tipo;
}
// Valor listo pa SQL
function valorSQL(v){
  if(v === null || v === undefined) return 'NULL';
  if(typeof v === 'number') return String(v);
  return "'" + String(v).replace(/'/g, "''") + "'";
}
// Genera CREATE e INSERT de todas las tablas
function generarSQLTablas(dialecto){
  var sql = [];
  TABLAS.forEach(function(t){
    var cols = t.columnas.map(function(c){
      return c[0] + ' ' + tipoColumna(c[1], dialecto);
    }).join(', ');
    sql.push('CREATE TABLE ' + t.nombre + ' (' + cols + ');');
    var filas = t.filas.map(function(f){
      return '(' + f.map(valorSQL).join(',') + ')';
    }).join(',');
    sql.push('INSERT INTO ' + t.nombre + ' VALUES ' + filas + ';');
  });
  return sql;
}
// fin generar tablas

// ===== TABLITAS VISUALES =====
// Dibuja una tabla visual
function _tabla(nombre, cols, filas){
  var h = '<div style="display:inline-block;vertical-align:top;margin:0 8px 8px 0"><b>' + nombre + '</b><table style="border-collapse:collapse;font-size:12px"><tr>';
  cols.forEach(function(c){
    h += '<th style="border:1px solid #00e5ff;padding:2px 6px;text-align:left">' + c + '</th>';
  });
  h += '</tr>';
  filas.forEach(function(f){
    h += '<tr>';
    f.forEach(function(v){
      var esNull = (v === null || v === undefined);
      h += '<td style="border:1px solid #555;padding:2px 6px' + (esNull ? ';color:#888;font-style:italic' : '') + '">' + (esNull ? 'NULL' : escHTML(v)) + '</td>';
    });
    h += '</tr>';
  });
  return h + '</table></div>';
}
// Tablitas desde la definicion unica
var TABLAS_POR_NOMBRE = {};
TABLAS.forEach(function(t){
  TABLAS_POR_NOMBRE[t.nombre] = _tabla(
    t.nombre,
    t.columnas.map(function(c){ return c[0]; }),
    t.filas
  );
});
var _T_TODAS = TABLAS.map(function(t){ return TABLAS_POR_NOMBRE[t.nombre]; }).join('');
var TABLAS_NIVEL = {
  diaria: TABLAS_POR_NOMBRE.players + TABLAS_POR_NOMBRE.guilds,
  joins: TABLAS_POR_NOMBRE.players + TABLAS_POR_NOMBRE.guilds + TABLAS_POR_NOMBRE.matches,
  autojoin: TABLAS_POR_NOMBRE.assassins + TABLAS_POR_NOMBRE.players,
  union: TABLAS_POR_NOMBRE.gods + TABLAS_POR_NOMBRE.champions + TABLAS_POR_NOMBRE.players + TABLAS_POR_NOMBRE.warriors
};
['groupby','having','orderby','limit','agregados','texto','nulos','subquery','cte','window','insert','update','delete','sucios','sucio1','proyecto','case','cast','exists','cte_window','crear','index','transacciones','recursivo','dialecto'].forEach(function(k){
  TABLAS_NIVEL[k] = _T_TODAS;
});
// Tablas que usa una consulta
function tablasDeConsulta(sql){
  var encontradas = [];
  if(!sql) return encontradas;
  var texto = ' ' + String(sql).toLowerCase() + ' ';
  Object.keys(TABLAS_POR_NOMBRE).forEach(function(nombre){
    var re = new RegExp('\\b(from|join|into|update|,)\\s*(public\\.)?["\']?' + nombre + '\\b');
    if(re.test(texto) && encontradas.indexOf(nombre) === -1) encontradas.push(nombre);
  });
  return encontradas;
}
// Muestra tablitas del nivel, siempre visible
// sql opcional: si viene, enseña las tablas de ESA consulta (diaria IA)
function mostrarTablasNivel(nn, sql){
  var box = el('tablasBox');
  var detalle = el('tablasDetalle');
  if(!box || !detalle) return;
  var usadas = tablasDeConsulta(sql || (typeof respReal !== 'undefined' ? respReal : ''));
  usadas = usadas.filter(function(n){ return TABLAS_POR_NOMBRE[n]; });
  detalle.innerHTML = usadas.length
    ? usadas.map(function(n){ return TABLAS_POR_NOMBRE[n]; }).join('')
    : sql
      ? Object.keys(TABLAS_POR_NOMBRE).map(function(n){ return TABLAS_POR_NOMBRE[n]; }).join('')
      : (TABLAS_NIVEL[nn] || TABLAS_POR_NOMBRE.players);
  detalle.style.display = 'none';
  box.style.display = 'block';
}
var _btnTablas = document.getElementById('btnTablas');
if(_btnTablas){
  _btnTablas.onclick = function(){
    var d = document.getElementById('tablasDetalle');
    if(d) d.style.display = d.style.display === 'none' ? 'block' : 'none';
  };
}
// ===== GEN - Elige pregunta =====
// Saca version segun dialecto
function campoDialecto(v){
  if(v && typeof v === 'object' && !Array.isArray(v))
    return v[DIALECTO] !== undefined ? v[DIALECTO] : (v.sqlite !== undefined ? v.sqlite : v.postgres);
  return v;
}
// Elige pregunta del nivel
function gen(nn, id){
  var arr = PASOS_POR_NIVEL[nn] || PASOS_POR_NIVEL['intro'];

  // Baraja separada por dialecto en niveles que cambian
  var claveBaraja = NIVELES_QUE_CAMBIAN.indexOf(nn) !== -1 ? nn + '_' + DIALECTO : nn;
  if(!window._baraja) window._baraja = {};
  if(!window._baraja[claveBaraja]){
    var practica = [];
    for(var i = 10; i < arr.length; i++) practica.push(i);
    practica.sort(function(){ return Math.random() - 0.5; });
    window._baraja[claveBaraja] = { lista: practica, pos: 0 };
  }

  var idx = 0;
  var esTeoria = false;

  // id es tu progreso 0 a 49
  if(typeof id === 'number' && id >= 0 && id < 10){
    idx = id;
    esTeoria = true;
  } else {
    var b = window._baraja[claveBaraja];
    if(!b.lista.length){
      // Banco sin practica: cae a teoria al azar
      idx = Math.floor(Math.random() * Math.min(10, arr.length));
      esTeoria = true;
    } else {
      if(b.pos >= b.lista.length){
        b.lista.sort(function(){ return Math.random() - 0.5; });
        b.pos = 0;
      }
      idx = b.lista[b.pos];
      b.pos++;
    }
  }

  var p = arr[idx];
  var q = campoDialecto(p.q);
  var r = campoDialecto(p.r);
  var h = campoDialecto(p.h) || '';
  var oPropias = campoDialecto(p.opts || p.o);

  // Teoria es opcion multiple
  if(esTeoria || idx < 10){
    var opts;
    if(oPropias && oPropias.length >= 4){
      opts = oPropias.slice(0, 4);
      // La correcta siempre entra
      if(opts.indexOf(r) === -1) opts[3] = r;
    } else {
      opts = [r];
      // Opciones falsas SOLO de teoria (primeras 10) y del mismo tipo:
      // si la correcta no es consulta, ninguna falsa puede ser consulta.
      var esConsulta = function(t){ return /^\s*SELECT\b/i.test(String(t)); };
      var pool = [];
      for(var k = 0; k < 10 && k < arr.length; k++){
        if(k === idx) continue;
        var cand = campoDialecto(arr[k].r);
        if(cand && opts.indexOf(cand) === -1 && esConsulta(cand) === esConsulta(r)){
          pool.push(cand);
        }
      }
      // Si no alcanzan del mismo tipo, completa con teoria en general
      if(pool.length < 3){
        for(var k2 = 0; k2 < 10 && k2 < arr.length; k2++){
          if(k2 === idx) continue;
          var cand2 = campoDialecto(arr[k2].r);
          if(cand2 && opts.indexOf(cand2) === -1 && pool.indexOf(cand2) === -1){
            pool.push(cand2);
          }
        }
      }
      pool.sort(function(){ return Math.random() - 0.5; });
      opts = opts.concat(pool.slice(0, 3));
    }
    opts.sort(function(){ return Math.random() - 0.5; });
    return { q: q, h: h, resp: r, modo: 'mc', opts: opts };
  }
  // Practica es tipear
  return { q: q, h: h, resp: r, modo: 'type', opts: null };
}
// Elige pregunta de practica SIN tocar la baraja del nivel (para diaria IA)
function genSinBaraja(nn){
  var arr = PASOS_POR_NIVEL[nn] || PASOS_POR_NIVEL['intro'];
  if(arr.length <= 10) return null;
  var idx = 10 + Math.floor(Math.random() * (arr.length - 10));
  var p = arr[idx];
  return { q: campoDialecto(p.q), h: campoDialecto(p.h) || '', resp: campoDialecto(p.r), modo: 'type', opts: null };
}
// ===== Opciones de Respuesta ====
// Busca opts del paso actual
function buscarOptsDelPaso(){
  if(typeof PASOS_POR_NIVEL === 'undefined') return null;
  var bancos = Object.keys(PASOS_POR_NIVEL);
  for(var i = 0; i < bancos.length; i++){
    var arr = PASOS_POR_NIVEL[bancos[i]] || [];
    for(var j = 0; j < arr.length; j++){
      var p = arr[j];
      if(p && p.opts && normJoin(campoDialecto(p.r)) === normJoin(respReal)){
        return p.opts;
      }
    }
  }
  return null;
}
/// ===== MODO BLOQUES: niveles, examen, diaria, misiones RECLUTA =====
// Prestigio, gremio, legend y modo libre: a tipear.
var modoBloques = localStorage.getItem('modoBloques_sqljourney') === '1';

function partirSQL(s){
  var toks = String(s).match(/'[^']*'|\w+\([^)]*\)|\w+\.\w+|>=|<=|<>|!=|\|\||::|[(),;]|[^\s(),;]+/g) || [];
  var out = [];
  toks.forEach(function(t){
    if(t === ',' && out.length) out[out.length-1] += ',';
    else out.push(t);
  });
  return out;
}
function distractoresSQL(correctos, cuantos, deTodos){
  var pool = [];
  var niveles = deTodos
    ? (typeof getHechos === 'function' ? getHechos() : Object.keys(PASOS_POR_NIVEL))
    : [window._nivelPregunta];
  niveles.forEach(function(nn){
    var arr = (typeof PASOS_POR_NIVEL !== 'undefined' && PASOS_POR_NIVEL[nn]) || [];
    arr.slice(10).forEach(function(p){
      partirSQL(campoDialecto(p.r)).forEach(function(t){
        if(correctos.indexOf(t) === -1 && pool.indexOf(t) === -1 && t.length > 1) pool.push(t);
      });
    });
  });
  pool.sort(function(){ return Math.random() - 0.5; });
  return pool.slice(0, cuantos);
}
function pintarBloques(box, inp, btnEjecutar, checarActual, cuantos, deTodos){
  var viejos = box.querySelectorAll('.bloquesBox');
  viejos.forEach(function(b){ b.remove(); });
  var toggle = document.createElement('button');
  toggle.className = 'btn bloquesBox';
  toggle.textContent = modoBloques ? '⌨️ ESCRIBIR' : '🧩 BLOQUES (sin escribir)';
  toggle.onclick = function(){
    modoBloques = !modoBloques;
    localStorage.setItem('modoBloques_sqljourney', modoBloques ? '1' : '0');
    renderOpciones(examenActivo);
  };
  box.appendChild(toggle);
  if(!modoBloques) return;
  inp.style.display = 'none';
  if(btnEjecutar) btnEjecutar.style.display = 'none';

  var correctos = partirSQL(respReal);
  var banco = correctos.concat(distractoresSQL(correctos, cuantos, deTodos));
  banco.sort(function(){ return Math.random() - 0.5; });
  var armados = [];

  var zona = document.createElement('div');
  zona.className = 'bloquesBox';
  zona.style.cssText = 'min-height:52px;border:2px dashed #00e5ff;border-radius:10px;padding:8px;margin:8px 0;display:flex;flex-wrap:wrap;gap:6px;align-content:flex-start';
  var bancoBox = document.createElement('div');
  bancoBox.className = 'bloquesBox';
  bancoBox.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;justify-content:center;padding:8px 0';
  var btn = document.createElement('button');
  btn.className = 'btn bloquesBox';
  btn.style.background = '#00e5ff'; btn.style.color = '#000';
  btn.textContent = '▶ EJECUTAR QUERY';
  btn.onclick = function(){
    if(respondido) return intentarSiguiente();
    if(!armados.length) return;
    tiempoInicio = null;
    var armado = armados.join(' ');
    var sinEspacios = function(s){ return String(s).replace(/\s+/g, '').toLowerCase(); };
    checarActual(sinEspacios(armado) === sinEspacios(respReal) ? respReal : armado);
  };
  function bloque(txt, enZona, idx){
    var b = document.createElement('button');
    b.textContent = txt;
    b.style.cssText = 'background:' + (enZona ? '#005f73' : '#111') + ';color:#fff;border:1px solid #00e5ff;border-radius:8px;padding:8px 12px;font-family:monospace;font-size:15px;cursor:pointer';
    b.onclick = function(){
      if(respondido) return;
      if(enZona){ armados.splice(idx, 1); }
      else { armados.push(txt); b.disabled = true; b.style.opacity = '.25'; }
      repintarZona();
    };
    return b;
  }
  function repintarZona(){
    zona.innerHTML = '';
    if(!armados.length) zona.innerHTML = '<span style="color:#888">Toca los bloques en orden...</span>';
    armados.forEach(function(t, i){ zona.appendChild(bloque(t, true, i)); });
    var usados = armados.slice();
    Array.prototype.forEach.call(bancoBox.children, function(b){
      var i = usados.indexOf(b.textContent);
      if(i !== -1){ usados.splice(i, 1); b.disabled = true; b.style.opacity = '.25'; }
      else { b.disabled = false; b.style.opacity = '1'; }
    });
  }
  banco.forEach(function(t){ bancoBox.appendChild(bloque(t, false)); });
  box.appendChild(zona);
  box.appendChild(bancoBox);
  box.appendChild(btn);
  repintarZona();
}
// Pinta opciones o input
function renderOpciones(esExamen){
  const box = el('opciones');
  if(!box) return;
  box.innerHTML = '';
  const checarActual = (v) => esExamen ? checarExamen(v)
    : diariaActiva ? checarDiaria(v)
    : misionActiva ? checarMision(v)
    : checar(v);
  if(modo === 'mc'){
    // Las opts del banco mandan sobre las generadas
    var delBanco = buscarOptsDelPaso();
    if(delBanco) window._lastOpts = delBanco;
    var crudas = campoDialecto(window._lastOpts);
    if(!Array.isArray(crudas)) crudas = [];
    var vistas = {}, limpias = [];
    crudas.forEach(function(o){
      var txt = String(campoDialecto(o));
      var clave = normJoin(txt);
      if(!vistas[clave]){ vistas[clave] = true; limpias.push(txt); }
    });
    if(!vistas[normJoin(respReal)]) limpias.push(respReal);
    // Maximo 4 opciones y la correcta siempre entra
    if(limpias.length > 4){
      var correcta = limpias.filter(function(o){ return normJoin(o) === normJoin(respReal); })[0];
      var falsas = limpias.filter(function(o){ return normJoin(o) !== normJoin(respReal); });
      limpias = falsas.slice(0, 3).concat([correcta]);
    }
    var llave = normJoin(respReal) + '|' + limpias.map(normJoin).join('|');
    if(window._optsLlave !== llave){
      window._optsLlave = llave;
      window._optsRevueltas = limpias.slice();
      for(var i = window._optsRevueltas.length - 1; i > 0; i--){
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = window._optsRevueltas[i];
        window._optsRevueltas[i] = window._optsRevueltas[j];
        window._optsRevueltas[j] = tmp;
      }
    }
    var letras = ['A','B','C','D'];
    window._optsRevueltas.forEach((o, i) => {
      const b = document.createElement('button');
      b.className = 'opt';
      b.textContent = (letras[i] || '') + ') ' + o;
      b.disabled = respondido;
      b.onclick = () => {
        if(respondido) return;
        if(normJoin(o) !== normJoin(respReal)) b.disabled = true;
        checarActual(o);
      };
      box.appendChild(b);
    });
    return;
  }
  const inp = document.createElement('input');
  inp.className = 'inputResp';
  inp.id = 'inpResp';
  inp.placeholder = esExamen ? 'Examen - Sin pista - Escribe tu SQL...'
    : diariaActiva ? (window._diariaIA ? 'Diaria IA - Corrige la consulta...' : 'Diaria - Sin pista - Escribe tu SQL...')
    : misionActiva ? 'Mision - Escribe tu SQL...'
    : 'Escribe tu SQL aqui - NO SE PUEDE PEGAR, TIPEA...';
  inp.autocomplete = 'off';
  inp.autocapitalize = 'off';
  inp.autocorrect = 'off';
  inp.spellcheck = false;
  inp.onpaste = e => e.preventDefault();
  inp.oninput = () => empezarWPM();
  inp.onkeydown = e => {
    if(e.key !== 'Enter') return;
    e.preventDefault();
    e.stopPropagation();
    if(respondido) return intentarSiguiente();
    if(!inp.value.trim()) return;
    checarActual(inp.value);
  };
  box.appendChild(inp);
  const btn = document.createElement('button');
  btn.className = 'btn';
  btn.style.background = esExamen ? '#ff2e88' : diariaActiva ? '#ffe600' : '#00e5ff';
  btn.style.color = '#000';
  btn.textContent = esExamen ? '▶ RESPONDER EXAMEN'
    : diariaActiva ? (window._diariaIA ? '▶ CORREGIR CONSULTA' : '▶ RESPONDER DIARIA')
    : misionActiva ? '▶ RESPONDER MISION'
    : '▶ EJECUTAR QUERY';
  btn.onclick = () => {
    if(respondido) return intentarSiguiente();
    if(!inp.value.trim()){ inp.focus(); return; }
    checarActual(inp.value);
  };
  box.appendChild(btn);
  // Bloques: niveles, examen, diaria y recluta. Prestigio, gremio y legend a tipear.
  var bloquesOk = true, cuantos = 3, deTodos = false;
  if(examenActivo){ if(examenEsPrestigio) bloquesOk = false; cuantos = 5; deTodos = true; }
  else if(diariaActiva){ deTodos = true; }
  else if(misionActiva){ if(!misionActual || misionActual.tier !== 'RECLUTA') bloquesOk = false; deTodos = true; }
  if(bloquesOk) pintarBloques(box, inp, btn, checarActual, cuantos, deTodos);
  setTimeout(function(){ try{ inp.focus(); }catch(e){} }, 100);
}
// Saca ID numerico limpio
function sacarId(x){
  if(typeof x === 'number') return x;
  if(x && typeof x === 'object') return x.id ?? x.ID ?? 0;
  return parseInt(String(x || '').replace(/\D/g, ''), 10) || 0;
}
// Historial de diarias por fecha
function registrarDiariaHoy(score){
  var h = {};
  try{ h = JSON.parse(localStorage.getItem('diariaHistorial_sqljourney') || '{}'); }catch(e){}
  var d = new Date();
  var clave = d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate();
  if(h[clave] === undefined || score > h[clave]) h[clave] = score;
  try{ localStorage.setItem('diariaHistorial_sqljourney', JSON.stringify(h)); }catch(e){}
}
// Pinta el calendario del mes
function pintarCalendario(){
  var box = el('calendarioBox');
  if(!box) return;
  var h = {};
  try{ h = JSON.parse(localStorage.getItem('diariaHistorial_sqljourney') || '{}'); }catch(e){}
  var hoy = new Date(), ano = hoy.getFullYear(), mes = hoy.getMonth();
  var dias = new Date(ano, mes+1, 0).getDate();
  var nombres = ['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];
  var html = '<div style="margin-top:10px">📅 ' + nombres[mes] + ' ' + ano + '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-top:6px">';
  for(var dia = 1; dia <= dias; dia++){
    var clave = ano + '-' + (mes+1) + '-' + dia;
    var marca = '·', color = '#333';
    if(h[clave] !== undefined){ marca = h[clave] >= 5 ? '✅' : '❌'; color = h[clave] >= 5 ? '#00ff9d' : '#ff3860'; }
    else if(dia < hoy.getDate()){ marca = '✖'; color = '#555'; }
    if(dia === hoy.getDate()) color = '#ffe600';
    html += '<div style="border:1px solid ' + color + ';padding:4px;text-align:center;font-size:12px">' + dia + '<br>' + marca + '</div>';
  }
  box.innerHTML = html + '</div></div>';
}
// Enganches del calendario, no tocar
if(typeof terminarDiaria === 'function' && !terminarDiaria._cal){
  var _terminarDiariaOrig = terminarDiaria;
  terminarDiaria = function(){ registrarDiariaHoy(diariaScore); _terminarDiariaOrig(); pintarCalendario(); };
  terminarDiaria._cal = true;
}
if(typeof mostrarDiariaBox === 'function' && !mostrarDiariaBox._cal){
  var _mostrarDiariaBoxOrig = mostrarDiariaBox;
  mostrarDiariaBox = function(){ _mostrarDiariaBoxOrig(); pintarCalendario(); };
  mostrarDiariaBox._cal = true;
}

// Avanza a siguiente ejercicio
function siguiente(){
  if(examenActivo) return siguienteExamen();
  if(diariaActiva) return siguienteDiaria();
  if(misionActiva) return siguientePasoMision();
  // MODO IA: candado, se abre con 27 niveles hechos
  if(nivelActual === 'maestro' && nivelesCompletados < 27){
    alert('🔒 MODO IA\n\nEs lo real: se desbloquea con 27 niveles hechos.\nLlevas ' + nivelesCompletados + '/27.');
    nivelActual = (nivelesHechos && nivelesHechos.length) ? nivelesHechos[nivelesHechos.length-1] : 'intro';
    var s = el('nivel'); if(s) s.value = nivelActual;
  }
  respondido = false;
  tiempoInicio = null;
  el('msg').textContent = '';
  el('ayudaBox').style.display = 'none';
  el('esquemaBox').style.display = 'none';
  if(el('pythonBox')) el('pythonBox').style.display = 'none';
  const btnPista = el('btnPista');
  btnPista.disabled = false;
  btnPista.textContent = '💡 VER PISTA';
  const cur = nivelActual;
  // MODO IA: reto al azar, solo de niveles que ya hiciste
  var hechosIA = (nivelesHechos || []).filter(function(k){ return ORDEN_NIVELES.indexOf(k) !== -1; });
  const nn = cur === 'maestro'
    ? (hechosIA.length ? hechosIA[Math.floor(Math.random() * hechosIA.length)] : 'intro')
    : cur;
  window._nivelPregunta = nn;
  var total = (PASOS_POR_NIVEL[nn] || []).length || 50;
  var llevo = Math.min(progresoNivel[nn] || 0, total - 1);
  var etiqueta = NIVELES_QUE_CAMBIAN.indexOf(nn) !== -1
    ? ' [' + (DIALECTO === 'postgres' ? 'POSTGRES' : 'SQLITE') + ']' : '';
  el('tema').textContent = cur === 'maestro'
    ? '🤖 MODO IA - ' + (NIV_TIT[nn] || nn) + ' - Retos: ' + (stats.maestroHechos || 0)
    : (NIV_TIT[cur] || cur) + etiqueta + ' - Llevas ' + llevo + '/' + total;
  el('contador').textContent = cur === 'maestro' ? 'Reto IA · con pista · bloques o tipeo' : 'Ejercicio ' + (llevo + 1) + ' / ' + total;
  el('barra').style.width = (llevo / total * 100) + '%';
  // MODO IA: solo practica, nada de teoria
  idActual = cur === 'maestro' ? 10 + Math.floor(Math.random() * 40) : llevo;
  idActualGlobal = idActual;
  ejercicioActual = idActual;
  // Repetir reusa el mismo ejercicio, no saca otro de la baraja
  var g;
  if(forzado !== null && window._ultimoEjercicio && window._ultimoEjercicio.nn === nn){
    g = window._ultimoEjercicio.g;
    window._repitiendo = true;
  }else{
    g = gen(nn, idActual);
    window._ultimoEjercicio = {nn: nn, g: g};
    window._repitiendo = false;
  }
  forzado = null;
  resp = respReal = g.resp;
  modo = g.modo;
  window._lastOpts = g.opts || null;
  el('pregunta').innerHTML = g.q;
  el('ayuda').textContent = g.h || '';
  mostrarTablasNivel(nn);
  if(el('resultadoBox')) el('resultadoBox').style.display = 'none';
  renderOpciones(false);
  guardar();
}

// JOIN e INNER JOIN valen igual
function normJoin(s){
  return norm(s || '')
    .replace(/\binner\s+join\b/g, 'join')
    .replace(/\bleft\s+outer\s+join\b/g, 'left join')
    .replace(/\bright\s+outer\s+join\b/g, 'right join')
    .replace(/\bfull\s+outer\s+join\b/g, 'full join');
}
// Revisa respuesta de nivel
function checar(val){
  if(redencion.activa) return;
  if(examenActivo){ checarExamen(val); return; }
  if(diariaActiva){ checarDiaria(val); return; }
  if(misionActiva){ checarMision(val); return; }
  if(respondido) return;
  var ok = modo == 'type' ? normJoin(val || '') === normJoin(respReal) : norm(val || '') === norm(respReal);
  if(ok){
    respondido = true;
    // Repetir es practica: no da XP ni avanza progreso
    var gano = window._repitiendo ? 0 : (modo == 'type' ? 15 : 10);
    xp += gano; racha++;
    var curN = window._nivelPregunta || (nivelActual === 'maestro' ? 'intro' : nivelActual);
    var total = (PASOS_POR_NIVEL[curN] || []).length || 50;
    if(!window._repitiendo) progresoNivel[curN] = (progresoNivel[curN] || 0) + 1;
    if(progresoNivel[curN] >= total){
      progresoNivel[curN] = 0;
      if(!nivelesHechos.includes(curN)){ nivelesHechos.push(curN); guardarNivelesHechos(); }
      nivelesCompletados = nivelesUnion().length;
      var enDialecto = NIVELES_QUE_CAMBIAN.indexOf(curN) !== -1
        ? ' en ' + (DIALECTO === 'postgres' ? 'Postgres' : 'SQLite') : '';
      alert('🎉 NIVEL COMPLETADO' + enDialecto + '! ' + (NIV_TIT[curN] || curN) + ' - Ya llevas ' + nivelesCompletados + ' niveles. ¡Sigue!');
    }
    wpmActual = modo == 'type' ? calcularWPM(val || '') : 0;
    if(wpmActual > (stats.mejorWPM || 0)) stats.mejorWPM = wpmActual;
    stats.comandosCompletos = (stats.comandosCompletos || 0) + 1;
    if(nivelActual === 'maestro') stats.maestroHechos = (stats.maestroHechos || 0) + 1;
    if(racha > (stats.mejorRacha || 0)) stats.mejorRacha = racha;
    if(racha === 5) stats.combo5 = (stats.combo5 || 0) + 1;
    if(racha === 10) stats.combo10 = (stats.combo10 || 0) + 1;
    if(racha === 15) stats.combo15 = (stats.combo15 || 0) + 1;
    if(racha === 20) stats.combo20 = (stats.combo20 || 0) + 1;
    if(racha === 25) stats.combo25 = (stats.combo25 || 0) + 1;
    if(racha === 30) stats.combo30 = (stats.combo30 || 0) + 1;
    tiempoInicio = null;
    sonidoGamer(racha == 30 ? 'fanfarria30' : racha == 25 ? 'boss25' : racha == 20 ? 'power15' : racha == 15 ? 'ring20' : racha == 10 ? 'racha10' : racha == 5 ? 'racha5' : racha >= 2 ? 'racha' : 'bien');
    el('msg').innerHTML = '<span class="good">✅ ¡COMPILÓ! +' + gano + ' XP' + (modo == 'type' ? ' - ' + wpmActual + ' WPM' : '') + '</span>';
    actualizarPythonBox();
    mostrarResultado(val);
    el('msg').innerHTML += '<br><button class="btn" onclick="intentarSiguiente()" style="background:#00ff9d;color:#000;margin-top:8px">▶ SIGUIENTE</button>';
  } else {
    var rachaPerdida = racha;
    tiempoInicio = null;
    sonidoGamer('mal');
    el('msg').innerHTML = '<span class="bad">❌ ERROR 404: TU QUERY NO JALÓ - Respuesta:<br><code>' + String(respReal).replace(/</g,'&lt;') + '</code><br>LEELA y VUELVE A TIPEARLA</span>';
    actualizarPythonBox();
    if(rachaPerdida >= 3 && !redencion.usada){ mostrarRedencion(rachaPerdida); }
    else { racha = 0; redencion.usada = false; }
    if(modo == 'type'){
      var inp = el('inpResp');
      if(inp){
        inp.value = '';
        setTimeout(function(){ try{ inp.focus(); }catch(e){} }, 50);
      }
    }
  }
  guardar();
  actualizarBurbujaRacha();
}
// Avanza segun modo activo
function intentarSiguiente(){
  if(redencion.activa) return;
  if(!respondido) return;
  var activos = (examenActivo?1:0) + (diariaActiva?1:0) + (misionActiva?1:0);
  if(activos > 1){ abandonarTodo(); return; }
  if(examenActivo){ siguienteExamen(); return; }
  if(diariaActiva){ diariaIdx++; siguienteDiaria(); return; }
  if(misionActiva){ siguientePasoMision(); return; }
  siguiente();
}
document.addEventListener('keydown', e => {
  if(e.key !== 'Enter') return;
  if(redencion?.activa) return;
  if(!respondido && modo === 'type'){
    const inp = document.getElementById('inpResp');
    if(!inp || inp.disabled) return;
    e.preventDefault();
    if(examenActivo) checarExamen(inp.value);
    else if(diariaActiva) checarDiaria(inp.value);
    else if(misionActiva) checarMision(inp.value);
    else checar(inp.value);
  } else if(respondido){
    e.preventDefault();
    intentarSiguiente();
  }
});
// Repite ejercicio actual
function repetirEjercicio(){
  if(examenActivo || misionActiva || diariaActiva)
    return alert('🚫 En examen / misión / diaria no puedes repetir.');
  forzado = idActual;
  siguiente();
}
pintarCalendario();
// Disclaimers por brinco de concepto y arranque de acto
var DISCLAIMERS = {
  intro: {
    titulo: '🎮 ACTO I - La aldea',
    cuerpo: '<p>Llegaste a una aldea donde todo se guarda en tablas y nadie sabe quién es quién.</p>' +
      '<p>Tu trabajo: aprender a preguntarle a la base de datos. Eso es SQL, hacer preguntas y que te conteste.</p>' +
      '<p>Empiezas con una sola tabla, <b>players</b>. SELECT trae, FROM dice de dónde, WHERE filtra.</p>' +
      '<p>Tipea o game over.</p>'
  },
  alias: {
    titulo: '🎮 ACTO II - Ponle nombre',
    cuerpo: '<p>Ya sabes buscar. Ahora el gremio quiere reportes que se entiendan.</p>' +
      '<p>Con <b>AS</b> le cambias el nombre a una columna en el resultado: <code>nickname AS nombre</code>.</p>' +
      '<p>No cambias la tabla, nomás cómo se ve la respuesta. En empresa esto es el pan de cada día, los reportes no salen con nombres de columna crudos.</p>'
  },
  texto: {
    titulo: '🎮 ACTO III - Registros sucios',
    cuerpo: '<p>Los escribas de la aldea metieron datos como quisieron: mayúsculas, minúsculas, nombres pegados.</p>' +
      '<p>Ahora aprendes a limpiar texto: <b>UPPER</b>, <b>LOWER</b>, <b>LENGTH</b> y pegar pedazos con <code>||</code>.</p>' +
      '<p>Esto que parece cosmético es media chamba real de datos.</p>'
  },
  joins: {
    titulo: '⚠️ Momento. Esto cambia.',
    cuerpo: '<p>Hasta ahorita trabajaste con <b>una sola tabla</b>. Ahora vas a cruzar <b>dos</b>.</p>' +
      '<p>El puente es un número:<br><code>players.guild_id = guilds.id</code></p>' +
      '<p><b>JOIN</b> solo deja pasar a los que tienen pareja.<br>' +
      '<b>LEFT JOIN</b> protege a los del FROM aunque vengan solos, y rellena con NULL.<br>' +
      '<b>RIGHT JOIN</b> protege a los del JOIN.</p>' +
      '<p>Pro no tiene gremio. Con JOIN desaparece. Con LEFT JOIN sale con NULL.</p>' +
      '<p>Eso es todo el truco.</p>'
  },
  autojoin: {
    titulo: '⚠️ La misma tabla, dos veces.',
    cuerpo: '<p>Aquí no cruzas dos tablas distintas. Cruzas una tabla <b>consigo misma</b>.</p>' +
      '<p>Por eso lleva apodos: <code>assassins a</code> y <code>assassins b</code>. Sin apodo, SQL no sabe de cuál hablas.</p>' +
      '<p>El puente: <code>a.mentor_id = b.id</code>. El mentor de uno es el id del otro.</p>'
  },
  union: {
    titulo: '⚠️ Ahora se pega para abajo.',
    cuerpo: '<p>JOIN pega tablas de <b>lado</b>, más columnas. UNION pega resultados <b>uno abajo del otro</b>, más filas.</p>' +
      '<p>Regla: los dos SELECT deben traer el mismo número de columnas.</p>' +
      '<p>UNION quita repetidos. UNION ALL los deja.</p>'
  },
  cast: {
    titulo: '⚠️ Antes de convertir, conoce los tipos.',
    cuerpo: '<p>Cada dato tiene tipo. En SQLite son 5: <b>NULL</b> vacío, <b>INTEGER</b> entero, <b>REAL</b> decimal, <b>TEXT</b> texto y <b>BLOB</b> binario.</p>' +
      '<p><code>CAST(level AS TEXT)</code> lo vuelve texto. <code>CAST(score AS REAL)</code> lo vuelve decimal.</p>' +
      '<p>En empresa, MySQL y Postgres, hay más y son estrictos: <code>INT</code>, <code>DECIMAL(10,2)</code> para dinero, <code>VARCHAR(50)</code> texto con límite, <code>DATE</code>, <code>DATETIME</code>, <code>BOOLEAN</code>.</p>' +
      '<p>SQLite es flojo y a veces acepta texto donde va entero. Por eso existen los datos sucios que vas a limpiar después.</p>' +
      '<p>En Postgres CAST también jala, y además existe el atajo <code>level::TEXT</code>.</p>'
  },
  subquery: {
    titulo: '🎮 ACTO IV - Preguntas dentro de preguntas',
    cuerpo: '<p>Las preguntas de la aldea ya no caben en una sola consulta.</p>' +
      '<p>Primero se resuelve la de adentro, entre paréntesis, y su resultado se usa en la de afuera.</p>' +
      '<p>Ejemplo: jugadores con nivel mayor al promedio. Primero sacas el promedio, luego comparas.</p>'
  },
  cte: {
    titulo: '⚠️ Ponle nombre a tu consulta.',
    cuerpo: '<p>Con <code>WITH</code> armas una tablita temporal, le pones nombre, y luego la consultas como si fuera una tabla de verdad.</p>' +
      '<p>Es lo mismo que una subquery, pero se lee de arriba para abajo.</p>'
  },
  window: {
    titulo: '⚠️ Agrupar sin perder filas.',
    cuerpo: '<p>GROUP BY junta todo en una fila por grupo. Window calcula por grupo pero <b>deja cada fila</b>.</p>' +
      '<p><code>ROW_NUMBER()</code> numera las filas: 1, 2, 3 dentro de cada grupo.</p>'
  },
  insert: {
    titulo: '🎮 ACTO V - Ahora escribes tú',
    cuerpo: '<p>Dejaste de solo mirar. El gremio te dio permiso de escribir en la base, y lo que escribes se queda.</p>' +
      '<p>INSERT mete, UPDATE cambia, DELETE borra. Los tres <b>modifican</b> los datos.</p>' +
      '<p>Ojo con UPDATE y DELETE sin WHERE: le pegas a toda la tabla. En empresa eso es despido.</p>'
  },
  crear: {
    titulo: '🎮 ACTO VI - Construye la tuya',
    cuerpo: '<p>Ya no usas la base de otro. Ahora diseñas tablas desde cero.</p>' +
      '<p><b>CREATE TABLE</b> define columnas y tipos. <b>PRIMARY KEY</b> es el id único. <b>NOT NULL</b> obliga a llenar. <b>DEFAULT</b> pone valor si no mandas nada.</p>' +
      '<p>Después vienen índices, transacciones y hasta consultas que se llaman a sí mismas.</p>' +
      '<p>Esto ya es trabajo de DBA.</p>'
  }
};
function mostrarDisclaimer(clave){
  var d0 = DISCLAIMERS[clave];
  if(!d0 || document.getElementById('modalDisclaimer')) return false;
  if(examenActivo || diariaActiva || misionActiva) return false;
  var d = document.createElement('div');
  d.id = 'modalDisclaimer';
  d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:10000;display:flex;align-items:center;justify-content:center;padding:16px';
  d.innerHTML =
    '<div style="background:#111;color:#fff;border:2px solid #00ff9d;border-radius:12px;padding:20px;max-width:420px;max-height:85vh;overflow-y:auto;font-size:15px;line-height:1.5">' +
    '<h2 style="margin:0 0 10px;color:#00ff9d">' + d0.titulo + '</h2>' +
    d0.cuerpo +
    '<button class="btn" onclick="cerrarDisclaimer()" style="background:#00ff9d;color:#000;width:100%;margin-top:10px">▶ VA, ENTENDIDO</button>' +
    '</div>';
  document.body.appendChild(d);
  return true;
}
function cerrarDisclaimer(){
  var d = document.getElementById('modalDisclaimer');
  if(d) d.remove();
  if(!examenActivo && !diariaActiva && !misionActiva) siguiente();
}
// Si este nivel tiene disclaimer, lo muestra y frena. Sale cada vez que entras.
function revisarDisclaimer(){
  if(!DISCLAIMERS[nivelActual]) return false;
  return mostrarDisclaimer(nivelActual);
}
function cambiarNivel(){
  if(examenActivo || misionActiva || diariaActiva)
    return alert('🚫 Termina lo que estás haciendo primero.');
  nivelActual = nivel = el('nivel').value;
  lsSet('nivel_sqljourney', nivelActual);
  guardar();
  if(revisarDisclaimer()) return;
  siguiente();
}
// Rebaraja la practica del nivel actual, sin tocar progreso
function resetear(){
  if(examenActivo || diariaActiva || misionActiva) return alert('Termina lo que estas haciendo primero.');
  if(!confirm('🔀 ¿Rebarajar la práctica de este nivel?\n\nNo pierdes progreso ni XP, nomás se revuelve el mazo de preguntas.')) return;
  if(window._baraja){
    delete window._baraja[nivelActual];
    delete window._baraja[nivelActual + '_sqlite'];
    delete window._baraja[nivelActual + '_postgres'];
  }
  try{ localStorage.removeItem('mazoSQLJourney_' + nivelActual); }catch(e){}
  siguiente();
}
if(el('nivel')) el('nivel').value = nivelActual;
aplicarTema();
guardar();
actualizarBurbujaRacha();
siguiente();
iniciarFirebase();
var burb = el('burbujaRacha');
if(burb) burb.style.pointerEvents = "none";

// 5. Convierte SQL a Python
function pythonDe(sql){
  if(!sql) return '';
  var s=String(sql).trim();
  if(/^INSERT/i.test(s)) return "Python: conn.execute(\""+s.replace(/"/g,"'")+"\") # INSERT - modifica, no devuelve tabla";
  if(/^UPDATE/i.test(s)) return "Python: conn.execute(\""+s.replace(/"/g,"'")+"\") # UPDATE - cuidado, usa WHERE";
  if(/^DELETE/i.test(s)) return "Python: conn.execute(\""+s.replace(/"/g,"'")+"\") # DELETE - borra, haz backup antes";
  if(/^WITH/i.test(s)) return "Python: df = pd.read_sql(\""+s.replace(/"/g,"'")+"\", conn) # CTE en Python igual";
  return "Python: df = pd.read_sql(\""+s.replace(/"/g,"'")+"\", conn)  # luego df.head()";
}
// Muestra Python en caja HTML
function actualizarPythonBox(){
  var box = el('pythonBox');
  if(!box) return;
  if(typeof respReal !== 'undefined' && respReal && el('msg') && el('msg').innerHTML !== ''){
    box.style.display = 'block';
    box.textContent = '🐍 ' + pythonDe(respReal);
  } else {
    box.style.display = 'none';
  }
}
// 6. MOTORES REALES - SQLite y Postgres, cargan solo si hace falta
var dbReal = null, sqlListo = false;
var pgReal = null, pgListo = false;
var TABLAS_SQL = [
  "CREATE TABLE guilds (id INTEGER, name TEXT);",
  "INSERT INTO guilds VALUES (1,'Nova'),(2,'Rex'),(3,'Kai'),(4,'Dragon'),(5,'Vacio'),(6,'Nova');",
  "CREATE TABLE players (id INTEGER, nickname TEXT, level INTEGER, guild TEXT, guild_id INTEGER, referido_id INTEGER, created_at TEXT);",
  "INSERT INTO players VALUES (1,'Nuevo',20,'Nova',1,NULL,'2024-01-01'),(2,'Pro',15,NULL,NULL,1,'2024-02-01'),(3,'Kai',8,'Kai',3,1,'2024-03-01'),(4,'Luna',22,'Nova',1,1,'2024-01-15'),(5,'Max',NULL,NULL,NULL,NULL,NULL),(6,'Zoe',12,'Rex',2,4,'2024-04-01'),(7,NULL,5,'Nova',1,NULL,'2024-05-01'),(8,'Ana',18,'Nova',1,4,'2023-12-01'),(9,'Ivan',20,'Nova',1,1,'2024-06-01'),(10,'Mia',14,'Rex',2,4,'2024-06-15'),(11,'Leo',14,'Rex',2,6,'2024-07-01'),(12,'Sara',25,'Kai',3,NULL,'2024-07-15'),(13,'Omar',11,'Kai',3,3,'2024-08-01'),(14,'Nina',16,'Dragon',4,8,'2024-08-15'),(15,'Hugo',7,'Dragon',4,NULL,'2024-09-01'),(16,'Eva',21,NULL,NULL,2,'2024-09-15'),(17,'Nova',20,'Nova',1,1,'2024-10-01'),(18,'Rex',20,'Rex',2,6,'2024-10-15'),(19,' luna ',22,'Nova',1,4,'2024-11-01'),(20,'Luna',22,'Nova',1,4,'2024-11-15');",
  "CREATE TABLE matches (id INTEGER, player_id INTEGER, score INTEGER, fecha TEXT);",
  "INSERT INTO matches VALUES (1,1,100,'2024-01-15'),(2,1,200,'2024-02-15'),(3,3,80,'2024-03-15'),(4,4,200,'2024-01-20'),(5,6,90,'2024-04-20'),(6,1,150,'2024-03-01'),(7,1,120,'2024-04-01'),(8,4,180,'2024-02-20'),(9,4,160,'2024-03-20'),(10,6,110,'2024-05-20'),(11,6,130,'2024-06-20'),(12,3,95,'2024-04-15'),(13,3,105,'2024-05-15'),(14,8,140,'2024-01-10'),(15,8,170,'2024-02-10'),(16,9,60,'2024-06-10'),(17,10,75,'2024-06-25'),(18,2,85,'2024-03-10'),(19,12,190,'2024-07-20'),(20,12,175,'2024-08-20');",
  "CREATE TABLE warriors (id INTEGER, nickname TEXT, level INTEGER, power INTEGER, guild TEXT, guild_id INTEGER);",
  "INSERT INTO warriors VALUES (1,'Tanque',10,80,'Nova',1),(2,'Rex',15,80,'Rex',2),(3,'Kai',8,40,'Kai',3),(4,'Luna',22,110,'Nova',1),(5,'Max',5,NULL,NULL,NULL),(6,'Boss',20,100,NULL,NULL),(7,'Aria',18,90,'Nova',1),(8,'Bruno',12,70,'Rex',2),(9,'Ciro',9,55,'Kai',3),(10,'Duna',16,85,'Dragon',4),(11,'Enzo',14,65,'Dragon',4),(12,'Fara',20,95,'Rex',2);",
  "CREATE TABLE assassins (id INTEGER, nickname TEXT, level INTEGER, mentor_id INTEGER, guild TEXT, guild_id INTEGER);",
  "INSERT INTO assassins VALUES (1,'Maestro',30,NULL,'Nova',1),(2,'Sombra',18,1,'Nova',1),(3,'Novato',5,1,NULL,NULL),(4,'Ghost',15,1,'Rex',2),(5,'Kira',12,1,'Nova',1),(6,'Ryo',20,4,'Rex',2),(7,'Yuna',9,4,NULL,NULL),(8,'Sable',17,1,'Kai',3),(9,'Nova',20,4,'Rex',2),(10,'Ana',18,2,'Nova',1);",
  "CREATE TABLE gods (id INTEGER, nickname TEXT, level INTEGER);",
  "INSERT INTO gods VALUES (1,'Zeus',99),(2,'Hades',95),(3,'Nuevo',50),(4,'Atenea',99),(5,'Ares',95),(6,'Luna',50);",
  "CREATE TABLE champions (id INTEGER, nickname TEXT, level INTEGER);",
  "INSERT INTO champions VALUES (1,'Campeon',30),(2,'Leyenda',25),(3,'Nuevo',20),(4,'Luna',22),(5,'Kai',25),(6,'Zoe',25),(7,'Ana',20);"
];
// Carga sql.js si hace falta
function cargarScriptSQLJS(cb){
  if(typeof initSqlJs !== 'undefined') return cb(true);
  var s = document.createElement('script');
  var listo = false;
  function terminar(ok){
    if(listo) return;
    listo = true;
    cb(ok);
  }
  s.src = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/sql-wasm.js';
  s.onload = function(){ terminar(true); };
  s.onerror = function(){
    console.error('No se pudo cargar el script de sql.js');
    terminar(false);
  };
  setTimeout(function(){
    console.error('Timeout cargando el script de sql.js');
    terminar(false);
  }, 15000);
  document.head.appendChild(s);
}
// Crear base SQLite real
function iniciarSQLReal(){
  if(sqlListo) return Promise.resolve(true);
  if(window.__sqlPromesa) return window.__sqlPromesa;
  window.__sqlPromesa = new Promise(function(resolver){
    cargarScriptSQLJS(function(cargo){
      if(!cargo || typeof initSqlJs === 'undefined'){
        console.error('sql.js no cargó: initSqlJs no existe');
        window.__sqlPromesa = null;
        return resolver(false);
      }
      var timeout = setTimeout(function(){
        console.error('initSqlJs se quedó colgado, timeout de 20s');
        window.__sqlPromesa = null;
        resolver(false);
      }, 20000);
      initSqlJs({locateFile:function(f){ return 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/' + f; }}).then(function(SQL){
        clearTimeout(timeout);
        try{
          dbReal = new SQL.Database();
          TABLAS_SQL.forEach(function(q){ dbReal.run(q); });
          sqlListo = true;
          resolver(true);
        }catch(e){
          console.error('SQLite tronó creando tablas', e);
          dbReal = null;
          sqlListo = false;
          window.__sqlPromesa = null;
          resolver(false);
        }
      }).catch(function(e){
        clearTimeout(timeout);
        console.error('initSqlJs tronó', e);
        window.__sqlPromesa = null;
        resolver(false);
      });
    });
  });
  return window.__sqlPromesa;
}
// Dibuja tabla de resultado
function pintarResultado(box, columnas, filas){
  if(!filas.length){
    box.innerHTML = '<b>RESULTADO</b><br>Sin filas';
    box.style.display = 'block';
    return;
  }
  var h = '<b>RESULTADO</b><table style="border-collapse:collapse;margin-top:6px"><tr>';
  columnas.forEach(function(c){
    h += '<th style="border:1px solid #00ff9d;padding:2px 6px;text-align:left">' + escHTML(c) + '</th>';
  });
  h += '</tr>';
  filas.forEach(function(f){
    h += '<tr>';
    f.forEach(function(v){
      h += '<td style="border:1px solid #555;padding:2px 6px">' + (v === null || v === undefined ? 'NULL' : escHTML(v)) + '</td>';
    });
    h += '</tr>';
  });
  box.innerHTML = h + '</table>';
  box.style.display = 'block';
}
// Dibuja el resultado de tu query
function mostrarResultado(sql){
  var box = el('resultadoBox');
  if(!box){
    box = document.createElement('div');
    box.id = 'resultadoBox';
    box.style.cssText = 'background:#000;border:1px solid #00ff9d;color:#fff;font-family:monospace;font-size:12px;padding:8px;margin:8px 0;overflow-x:auto;text-align:left';
    el('msg').parentNode.insertBefore(box, el('msg').nextSibling);
  }
  if(!/^\s*(SELECT|WITH)\s/i.test(sql || '')){
    box.style.display = 'none';
    return;
  }
  if(DIALECTO === 'postgres'){
    if(!pgReal || !pgListo){
      box.innerHTML = '<b>RESULTADO</b><br>Cargando Postgres...';
      box.style.display = 'block';
       iniciarPostgres();
      return;
    }
    pgReal.query(sql).then(function(res){
      var columnas = res.fields.map(function(f){ return f.name; });
      var filas = res.rows.map(function(r){
        return columnas.map(function(c){ return r[c]; });
      });
      pintarResultado(box, columnas, filas);
    }).catch(function(e){
      box.innerHTML = '<b>RESULTADO</b><br>ERROR: ' + escHTML(e.message);
      box.style.display = 'block';
    });
    return;
  }
  if(!dbReal){
    box.style.display = 'none';
    return;
  }
  try{
    var res = dbReal.exec(sql);
    if(!res.length){
      box.innerHTML = '<b>RESULTADO</b><br>Sin filas';
      box.style.display = 'block';
      return;
    }
    pintarResultado(box, res[0].columns, res[0].values);
  }catch(e){
    box.innerHTML = '<b>RESULTADO</b><br>ERROR: ' + escHTML(e.message);
    box.style.display = 'block';
  }
}
// Ejecuta SELECT en SQLite y regresa texto comparable
function ejecutarSQLiteSync(sql){
  var res = dbReal.exec(sql);
  if(!res.length) return 'OK, sin filas.';
  var cols = res[0].columns;
  var txt = cols.join(' | ');
  res[0].values.forEach(function(f){
    txt += '\n' + f.map(function(v){ return v === null ? 'NULL' : v; }).join(' | ');
  });
  return txt;
}
// Compara resultado real, solo SQLite
function compararReal(userSQL, correctaSQL){
  if(DIALECTO === 'postgres') return null;
  if(!sqlListo || !dbReal) return null;
  if(!/^\s*(SELECT|WITH)\s/i.test(userSQL || '')) return null;
  if(!/^\s*(SELECT|WITH)\s/i.test(correctaSQL || '')) return null;
  try{
    var a = ejecutarSQLiteSync(userSQL);
    var b = ejecutarSQLiteSync(correctaSQL);
    return a === b;
  }catch(e){ return null; }
}
// Envuelve checar con motor real
function envolverChecar(nombre){
  if(!window[nombre] || window[nombre].__conSQL) return;
  var orig = window[nombre];
  var fn = function(val){
    try{
      if(compararReal(val || '', (typeof respReal !== 'undefined' ? respReal : '')) === true){
        return orig(typeof respReal !== 'undefined' ? respReal : val);
      }
    }catch(e){}
    return orig(val);
  };
  fn.__conSQL = true;
  window[nombre] = fn;
  try{
    if(nombre === 'checar') checar = fn;
    if(nombre === 'checarMision') checarMision = fn;
    if(nombre === 'checarExamen') checarExamen = fn;
    if(nombre === 'checarDiaria') checarDiaria = fn;
  }catch(e){}
}
setTimeout(function(){
  envolverChecar('checar');
  envolverChecar('checarMision');
  envolverChecar('checarExamen');
  envolverChecar('checarDiaria');
}, 500);
// 7. MODO LIBRE
// DIALECTO ya vive arriba
var pgCargando = false;

/// Cambia dialecto y repinta
function cambiarDialecto(d){
  if(d === DIALECTO) return;
  if(examenActivo || misionActiva || diariaActiva)
    return alert('🚫 Termina lo que estás haciendo primero.');
  activarDialecto(d, true);
  guardar();
  if(d === 'sqlite') iniciarSQLReal();
}
pintarToggleDialecto();
iniciarArranque();

// Carga PGlite y crea tablas
async function iniciarPostgres(){
  if(pgListo) return true;
  if(pgCargando) return esperarListo(function(){ return pgListo; }, 25000);
  pgCargando = true;
  try{
    var carga = (async function(){
      var mod = await import('https://cdn.jsdelivr.net/npm/@electric-sql/pglite/dist/index.js');
      pgReal = new mod.PGlite();
      await pgReal.exec(generarSQLTablas('postgres').join('\n'));
    })();
    var limite = new Promise(function(_, rechazar){
      setTimeout(function(){ rechazar(new Error('Postgres tardó más de 20 segundos')); }, 20000);
    });
    await Promise.race([carga, limite]);
    pgListo = true;
  }catch(e){
    console.error('PGlite no cargó', e);
    pgReal = null;
    pgListo = false;
  }
  pgCargando = false;
  return pgListo;
}
// Espera a que algo esté listo, con límite
function esperarListo(checar, limiteMs){
  return new Promise(function(resolver){
    var inicio = Date.now();
    var t = setInterval(function(){
      if(checar()){ clearInterval(t); resolver(true); }
      else if(Date.now() - inicio > limiteMs){ clearInterval(t); resolver(false); }
    }, 200);
  });
}
// Pantalla de arranque: carga SQLite y luego Postgres, uno por uno
async function iniciarArranque(){
  var btn = el('arranqueBtn');
  btn.disabled = true;
  btn.textContent = 'CARGANDO...';
  el('arranqueReintentar').style.display = 'none';
  el('arranqueSQLite').textContent = '⏳ Cargando SQLite...';
  el('arranquePostgres').textContent = '⏳ Esperando turno...';
  var okSQL = await Promise.race([
    iniciarSQLReal(),
    esperarListo(function(){ return sqlListo; }, 20000)
  ]);
  el('arranqueSQLite').textContent = okSQL ? '✅ SQLite listo' : '🚫 SQLite no cargó';
  el('arranquePostgres').textContent = '⏳ Cargando Postgres, en compus modestas puede tardar...';
  var okPG = await iniciarPostgres();
  el('arranquePostgres').textContent = okPG ? '✅ Postgres listo' : '🚫 Postgres no cargó, puedes jugar en SQLite';
  if(!okPG) el('arranqueReintentar').style.display = 'inline-block';
  btn.disabled = false;
  btn.textContent = '▶ JUGAR';
}
function entrarJuego(){
  el('arranqueBox').style.display = 'none';
  pintarToggleDialecto();
}
// Abre modo libre
function abrirModoLibre(){
  pintarToggleDialecto();
  el('modoLibreBox').style.display = 'flex';
  if(DIALECTO === 'sqlite' && !sqlListo) iniciarSQLReal();
  if(DIALECTO === 'postgres' && !pgListo){
    el('mlOut').textContent = 'Cargando Postgres, en compus modestas puede tardar. Escribe tu query y dale correr, espera solo.';
    iniciarPostgres().then(function(ok){
      if(DIALECTO !== 'postgres') return;
      el('mlOut').textContent = ok
        ? 'Postgres listo. Corre tu query.'
        : '🚫 Postgres no cargó. Revisa tu internet o cambia a SQLite.';
    });
  }
}
// Cierra modo libre
function cerrarModoLibre(){
  el('modoLibreBox').style.display = 'none';
}
// Ejecuta SQL segun dialecto
async function ejecutarReal(sql){
  if(DIALECTO === 'postgres') return ejecutarPostgres(sql);
  if(!dbReal) return 'ERROR: motor cargando, espera';
  try{
    var res = dbReal.exec(sql);
    if(!res.length) return 'OK, sin filas. (INSERT/UPDATE/DELETE aplicado)';
    var cols = res[0].columns;
    var txt = cols.join(' | ') + '\n' + cols.map(function(){ return '---'; }).join(' | ');
    res[0].values.forEach(function(f){
      txt += '\n' + f.map(function(v){ return v === null ? 'NULL' : v; }).join(' | ');
    });
    return txt;
  }catch(e){
    return 'ERROR: ' + e.message;
  }
}
// Ejecuta SQL en Postgres
async function ejecutarPostgres(sql){
  if(!pgListo){
    var ok = await iniciarPostgres();
    if(!ok || !pgReal) return 'ERROR: Postgres no pudo cargar, cambia a SQLite';
  }
  try{
    var res = await pgReal.exec(sql);
    var ultimo = null;
    res.forEach(function(r){ if(r.fields && r.fields.length) ultimo = r; });
    if(!ultimo) return 'OK, sin filas. (INSERT/UPDATE/DELETE aplicado)';
    var cols = ultimo.fields.map(function(f){ return f.name; });
    var txt = cols.join(' | ') + '\n' + cols.map(function(){ return '---'; }).join(' | ');
    ultimo.rows.forEach(function(f){
      txt += '\n' + cols.map(function(c){
        var v = f[c];
        if(v === null || v === undefined) return 'NULL';
        if(v instanceof Date) return v.toISOString().slice(0,10);
        return v;
      }).join(' | ');
    });
    return txt;
  }catch(e){
    return 'ERROR: ' + e.message;
  }
}
// Corre query modo libre
async function correrModoLibre(){
  var sql=el('mlInput').value||''; if(!sql.trim()) return;
  el('mlOut').textContent = (DIALECTO === 'postgres' && !pgListo)
    ? 'Cargando Postgres, en compus modestas puede tardar...'
    : 'Ejecutando...';
  var out=await ejecutarReal(sql);
  el('mlOut').textContent=out||'Sin resultado';
  el('mlPy').textContent='🐍 '+pythonDe(sql);
}
// ===== SELECTOR: actos, palomitas y MODO IA al final =====
var ACTOS = [
  {nombre:'⚔️ ACTO I: EL DESPERTAR', niveles:['intro','distinct','where','combo','paren','in','between','like']},
  {nombre:'🔨 ACTO II: LA FORJA', niveles:['alias','math','round','fechas','orderby','agregados','groupby','having']},
  {nombre:'🛡️ ACTO III: EL GREMIO', niveles:['texto','case','cast','joins','autojoin','union']},
  {nombre:'🌑 ACTO IV: ARTES OSCURAS', niveles:['subquery','cte','window']},
  {nombre:'☠️ ACTO V: CORRUPCIÓN', niveles:['insert','update','delete','sucios']},
  {nombre:'👑 ACTO VI: EL REINO', niveles:['crear','index','transacciones','recursivo','dialecto','proyecto']}
];
try{
  // Normaliza el (50) en nombres
  ORDEN_NIVELES.forEach(function(k){
    if(NOMBRES[k]) NOMBRES[k] = NOMBRES[k].replace(/\(\d+\)/,' (50)').replace(' (50) (50)',' (50)');
  });
  // Migra nivel viejo crud a insert
  if(nivelActual === 'crud') nivelActual = 'insert';
  var selActos = el('nivel');
  if(selActos){
    selActos.innerHTML = '';
    ACTOS.forEach(function(acto){
      var grupo = document.createElement('optgroup');
      grupo.label = acto.nombre;
      acto.niveles.forEach(function(k){
        if(ORDEN_NIVELES.indexOf(k) === -1) return; // nivel futuro sin banco, se salta
        var o = document.createElement('option');
        o.value = k;
        o.text = (nivelesHechos.includes(k) ? '✅ ' : '') + (NOMBRES[k] || k);
        grupo.appendChild(o);
      });
      if(grupo.children.length) selActos.appendChild(grupo);
    });
    var opMaestro = document.createElement('option');
    opMaestro.value = 'maestro';
    opMaestro.text = NOMBRES.maestro;
    selActos.appendChild(opMaestro);
    // Restaura nivel guardado si existe
    selActos.value = nivelActual;
    if(selActos.selectedIndex === -1) selActos.value = 'intro';
  }
}catch(e){}
// ===== TUTORIAL + ? =====

// Abre modal qué es SQL
function abrirQueEsSQL(){
  var m = document.getElementById('modalQueEsSQL');
  if(m) m.style.display = 'flex';
}
// Cierra modal qué es SQL
function cerrarQueEsSQL(){
  var m = document.getElementById('modalQueEsSQL');
  if(m) m.style.display = 'none';
}
// --- TUTORIAL 5 PASOS ---
// Muestra tutorial usando cascarón HTML
function mostrarTutorial(forzado){
  if(!forzado && localStorage.getItem('tutorial_sqljourney_visto')) return;
  var box = document.getElementById('tutorialBox');
  if(!box) return;
  var pasos = [
    '👋 PASO 1/5 - ¿CÓMO SE JUEGA?<br><br>Las primeras 10 preguntas de CADA nivel son TEORÍA, en orden.<br>Del 11 en adelante ya es PRÁCTICA para que tipees.',
    '⌨️ PASO 2/5 - ESCRIBE O ARMA.<br><br>En compu, tipea el SQL con tu teclado. En celular, pícale a 🧩 BLOQUES y arma la query tocando.<br>Pero ojo: prestigio, gremio y legend son a puro tipeo. Ahí se gana el título.',
    '🎮 PASO 3/5 - CONTROLES<br><br>PC: ENTER = EJECUTAR y pasa solo.<br>CEL: TAP en EJECUTAR y pasa solo.<br>💡 Si te atoras, dale a VER PISTA.',
    '🔥 PASO 4/5 - RACHA Y REDENCIÓN<br><br>Si aciertas varias seguidas, sube tu racha.<br>Si fallas, pierdes tu racha.<br>Pero si tienes racha 3+, te sale REDENCIÓN: 1 pregunta de tu progreso para quedarte con la mitad.',
    '🏆 PASO 5/5 - EXÁMENES Y PRESTIGIO<br><br>Cada 3 niveles = EXAMEN.<br>Cada 5 niveles = PRESTIGIO.<br>Completa niveles, junta XP, compra temas y conviértete en DIOS DEL SQL.'
  ];
  var i = 0;
  // Pinta paso actual del tutorial
  function pintar(){
    document.getElementById('tutorialTexto').innerHTML = pasos[i];
    document.getElementById('btnTutSig').textContent = (i === 4 ? 'YA ENTENDÍ, A JUGAR 🎮' : 'SIGUIENTE ➡️');
  }
  // Cierra tutorial y marca visto
  function cerrarTutorial(){
    localStorage.setItem('tutorial_sqljourney_visto','1');
    box.style.display = 'none';
  }
  document.getElementById('btnTutSig').onclick = function(){
    if(i === 4) cerrarTutorial();
    else { i++; pintar(); }
  };
  document.getElementById('btnTutSaltar').onclick = cerrarTutorial;
  box.style.display = 'flex';
  pintar();
}
window.addEventListener('load', function(){ setTimeout(function(){ mostrarTutorial(false); }, 600); });
document.addEventListener('keydown', function(e){ if(e.key === 'Escape') cerrarQueEsSQL(); });
