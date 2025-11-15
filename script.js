(function(){
  const $ = id => document.getElementById(id);

  // parse fractional strings like "1 1/8" or "1/8"
  function parseFractional(value){
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return isFinite(value)? value : NaN;
    let s = String(value).trim();
    if (!s) return NaN;
    s = s.replace(/，/g, ',').replace(/,/g, '.').replace(/\s+/g,' ');
    if (/^\d+\s+\d+\/\d+$/.test(s)){
      const [a, frac] = s.split(' ');
      const [n,d] = frac.split('/');
      return parseFloat(a) + (parseFloat(n)/parseFloat(d));
    }
    if (/^\d+\/\d+$/.test(s)){
      const [n,d] = s.split('/');
      return parseFloat(n)/parseFloat(d);
    }
    const n = parseFloat(s);
    return isFinite(n)? n : NaN;
  }

  // Format numbers: thousands separator and 4 decimals
  const nf = new Intl.NumberFormat('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  function formatNumber(v){
    if (v === null || v === undefined || isNaN(v)) return '—';
    return nf.format(Number(v));
  }

  function onlyPositiveInputHandler(e){
    const allowed = ['Backspace','Delete','ArrowLeft','ArrowRight','Tab'];
    if (allowed.includes(e.key)) return;
    if (e.key === '-') { e.preventDefault(); return; }
    const allowedChars = /[0-9\.\/\s]/;
    if (!allowedChars.test(e.key)) e.preventDefault();
  }

  function readNum(id){
    const el = $(id);
    if (!el) return NaN;
    const v = String(el.value).trim();
    if (v === '') return NaN;
    if (id === 'diam_cable' || id === 'diam_tambor') return parseFractional(v);
    const n = parseFloat(v.replace(/,/g,'.'));
    return isFinite(n)? n : NaN;
  }

  // required core fields for blocking navigation
  const REQUIRED_CORE = ['densidad_lodo','peso_sarta','long_sarta','long_hw','peso_hw','long_dc','peso_dc'];

  function markMissing(id){ const el = $(id); if (el) el.classList.add('missing'); }
  function clearMissing(id){ const el = $(id); if (el) el.classList.remove('missing'); }

  // compute helpers (KEEP formulas as in V98)
  function computeFactorFlotacion(densidad){
    if (isNaN(densidad) || densidad <= 0) return NaN;
    return 1 - (densidad / 7.85);
  }
  function computePesoAjustado(peso_sarta, long_sarta){
    if (isNaN(peso_sarta) || isNaN(long_sarta) || long_sarta <= 0) return NaN;
    return peso_sarta / long_sarta;
  }
  function computeConstanteC(peso_bha, Ff, peso_ajustado, long_bha){
    if ([peso_bha, Ff, peso_ajustado, long_bha].some(v=>isNaN(v))) return NaN;
    return (peso_bha * Ff) - (peso_ajustado * Ff * long_bha);
  }
  function computeTVR(P, W, Ff, L, M, C){
    if ([P, W, Ff, L, M, C].some(v=>isNaN(v))) return NaN;
    return (P * W * Ff * (L + P) + 2 * P * (2 * M + C)) / 1e6;
  }
  function computeTP(TVR1, TVR2, mode){
    if (isNaN(TVR1) || isNaN(TVR2)) return NaN;
    const diff = TVR2 - TVR1;
    if (mode === 'no_repasa') return diff;
    if (mode === 'repasa_each') return 2 * diff;
    return diff;
  }
  function computeTTF(P3, W, Ff, L, M){
    if ([P3, W, Ff, L, M].some(v=>isNaN(v))) return NaN;
    return (P3 * W * Ff * (L + P3) + 2 * P3 * (2 * M)) / 1e6;
  }
  function computeTTR(P4, WTR, Ff, LTR, M){
    if ([P4, WTR, Ff, LTR, M].some(v=>isNaN(v))) return NaN;
    return ( ((P4 * WTR * Ff) * (LTR + P4)) / 2 + (2 * P4 * M) ) / 1e6;
  }

  // update UI with computed values
  function computeAll(){
    // read inputs
    const equipoNombre = $('equipoNombre')?.value || '';
    const equipoCapacidad = readNum('equipoCapacidad');
    const m_block = readNum('m_block');
    const diam_cable = readNum('diam_cable');
    const densidad = readNum('densidad_lodo');
    const peso_sarta = readNum('peso_sarta');
    const long_sarta = readNum('long_sarta');
    const long_hw = readNum('long_hw');
    const long_dc = readNum('long_dc');
    const peso_hw = readNum('peso_hw');
    const peso_dc = readNum('peso_dc');
    const p = readNum('p_vr');
    const L = readNum('l_vr');
    const p2 = readNum('p2');
    const p3 = readNum('p3');
    const p4 = readNum('p4');
    const WTR = readNum('wtr');
    const LTR = readNum('l_tr');

    // factor flotacion
    const Ff = computeFactorFlotacion(densidad);
    $('ff') && ($('ff').textContent = isNaN(Ff)? '—' : formatNumber(Ff));

    // peso ajustado (peso_sarta is entered WITHOUT subtracting block/swivel/topdrive)
    const peso_ajustado = computePesoAjustado(peso_sarta, long_sarta);
    $('peso_ajustado') && ($('peso_ajustado').textContent = isNaN(peso_ajustado)? '—' : formatNumber(peso_ajustado));

    // BHA lengths and weights
    const long_bha = ((isNaN(long_hw)?0:long_hw) + (isNaN(long_dc)?0:long_dc));
    $('long_bha') && ($('long_bha').textContent = isNaN(long_bha)? '—' : formatNumber(long_bha));
    const peso_bha = ((isNaN(peso_hw)?0:peso_hw) + (isNaN(peso_dc)?0:peso_dc));
    $('peso_bha') && ($('peso_bha').textContent = isNaN(peso_bha)? '—' : formatNumber(peso_bha));

    // constante C
    const C = computeConstanteC(peso_bha, Ff, peso_ajustado, long_bha);
    $('const_c') && ($('const_c').textContent = isNaN(C)? '—' : formatNumber(C));

    // show equipo info
    $('out_equipo') && ($('out_equipo').textContent = equipoNombre || '—');
    $('out_capacidad') && ($('out_capacidad').textContent = isNaN(equipoCapacidad)? '—' : formatNumber(equipoCapacidad));
    $('out_m') && ($('out_m').textContent = isNaN(m_block)? '—' : formatNumber(m_block));
    $('out_diam_cable') && ($('out_diam_cable').textContent = isNaN(diam_cable)? '—' : formatNumber(diam_cable));
    $('out_diam_tambor') && ($('out_diam_tambor').textContent = (function(){ const d = readNum('diam_tambor'); return isNaN(d)? '—': formatNumber(d); })());

    // perimeter calculation from diam_tambor (in -> m)
    const diamIn = readNum('diam_tambor');
    if (isNaN(diamIn)){
      $('out_perimetro').textContent = '—';
    } else {
      const diamM = diamIn * 0.0254;
      const perim = Math.PI * diamM;
      $('out_perimetro').textContent = formatNumber(perim);
    }

    // TVR1
    const TVR1 = computeTVR(p, peso_ajustado, Ff, L, m_block, C);
    $('tvr1') && ($('tvr1').textContent = isNaN(TVR1)? '—' : formatNumber(TVR1));
    $('s_tvr1_big') && ($('s_tvr1_big').textContent = isNaN(TVR1)? '—' : formatNumber(TVR1));
    $('viaje_sencillo') && ($('viaje_sencillo').textContent = isNaN(TVR1)? '—' : formatNumber(TVR1/2));

    // TVR2 and TP
    const TVR2 = computeTVR(p2, peso_ajustado, Ff, L, m_block, C);
    $('tvr2') && ($('tvr2').textContent = isNaN(TVR2)? '—' : formatNumber(TVR2));
    $('s_tvr2_big') && ($('s_tvr2_big').textContent = isNaN(TVR2)? '—' : formatNumber(TVR2));

    const TP_no_repasa = computeTP(TVR1, TVR2, 'no_repasa');
    const TP_repasa = computeTP(TVR1, TVR2, 'repasa_each');
    $('tp_nr') && ($('tp_nr').textContent = isNaN(TP_no_repasa)? '—' : formatNumber(TP_no_repasa));
    $('tp_repasa') && ($('tp_repasa').textContent = isNaN(TP_repasa)? '—' : formatNumber(TP_repasa));
    $('s_tp_nr_big') && ($('s_tp_nr_big').textContent = isNaN(TP_no_repasa)? '—' : formatNumber(TP_no_repasa));
    $('s_tp_repasa_big') && ($('s_tp_repasa_big').textContent = isNaN(TP_repasa)? '—' : formatNumber(TP_repasa));

    // TTF
    const TTF = computeTTF(p3, peso_ajustado, Ff, L, m_block);
    $('ttf') && ($('ttf').textContent = isNaN(TTF)? '—' : formatNumber(TTF));
    $('ttf_sencillo') && ($('ttf_sencillo').textContent = isNaN(TTF)? '—' : formatNumber(TTF/2));
    $('s_ttf_big') && ($('s_ttf_big').textContent = isNaN(TTF)? '—' : formatNumber(TTF));
    $('s_ttf_sencillo_big') && ($('s_ttf_sencillo_big').textContent = isNaN(TTF)? '—' : formatNumber(TTF/2));

    // TTR
    const TTR = computeTTR(p4, WTR, Ff, LTR, m_block);
    $('ttr') && ($('ttr').textContent = isNaN(TTR)? '—' : formatNumber(TTR));
    $('s_ttr_big') && ($('s_ttr_big').textContent = isNaN(TTR)? '—' : formatNumber(TTR));

    // update outputs for responsable section (simple reflect)
    $('nombre_responsable') && $('out_nombre' ) && ($('out_nombre').textContent = ($('nombre_responsable')?.value || '—'));
    $('firma_responsable') && $('out_firma') && ($('out_firma').textContent = ($('firma_responsable')?.value || '—'));
  }

  // debounce helper
  function debounce(fn, wait=150){
    let t;
    return function(...args){ clearTimeout(t); t = setTimeout(()=>fn.apply(this,args), wait); }
  }

  // modal for missing required fields on navigation attempts
  function showMissingModal(missing){
    $('modalMessage').innerHTML = '<p>Faltan datos necesarios:</p><ul>' + missing.map(m=>`<li>${m}</li>`).join('') + '</ul>';
    $('modalOverlay').style.display = 'flex';
  }
  function hideModal(){ $('modalOverlay').style.display = 'none'; }

  function checkCoreMissing(){
    const missing = [];
    REQUIRED_CORE.forEach(id=>{
      const val = readNum(id);
      if (isNaN(val) || val === null) {
        missing.push(prettyName(id));
        markMissing(id);
      } else {
        clearMissing(id);
      }
    });
    return missing;
  }
  function prettyName(id){
    const map = {
      densidad_lodo: 'Densidad del lodo',
      peso_sarta: 'Peso total de la sarta',
      long_sarta: 'Longitud total de la sarta',
      long_hw: 'Longitud HW',
      peso_hw: 'Peso HW',
      long_dc: 'Longitud DC',
      peso_dc: 'Peso DC'
    };
    return map[id] || id;
  }

  // Tab handling with blocking navigation when core missing
  function initTabs(){
    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach(btn=>{
      btn.addEventListener('click', (e)=>{
        const target = btn.dataset.target;
        const current = document.querySelector('.tab-btn.active')?.dataset.target;
        // if navigating away from Datos to Calculos/Resultados, validate
        if (current === 'datosSection' && (target === 'calculosSection' || target === 'resultadosSection')){
          const missing = checkCoreMissing();
          if (missing.length){
            showMissingModal(missing);
            return; // block navigation
          }
        }
        // switch
        tabBtns.forEach(b=>b.classList.remove('active'));
        btn.classList.add('active');
        document.querySelectorAll('.tab-section').forEach(sec=>{
          sec.style.display = (sec.id === target)? '': 'none';
        });
      });
    });
    // default show Datos
    document.querySelectorAll('.tab-section').forEach((sec,i)=> sec.style.display = i===0? '': 'none');
  }

  // init description toggles
  function initDescriptions(){
    document.querySelectorAll('.desc-btn').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const id = btn.dataset.for;
        const el = $(id);
        if (!el) return;
        el.style.display = (el.style.display === 'none' || el.style.display === '')? 'block' : 'none';
      });
    });
  }

  // Attach events
  function attachInputs(){
    // numeric-labeled inputs (class "num") get positive-only handler
    document.querySelectorAll('input.num').forEach(inp=>{
      inp.addEventListener('keydown', onlyPositiveInputHandler);
      inp.addEventListener('input', debounce(()=>{ computeAll(); saveLocal(); }, 120));
      inp.addEventListener('blur', ()=>{ computeAll(); saveLocal(); });
    });
    // text inputs that should trigger updates (name, textarea, etc.)
    ['equipoNombre','diam_cable','nombre_responsable','firma_responsable','ultima_operacion'].forEach(id=>{
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', debounce(()=>{ computeAll(); saveLocal(); }, 120));
    });

    // modal handlers
    $('modalClose')?.addEventListener('click', hideModal);
    $('modalOk')?.addEventListener('click', ()=>{
      // focus first missing field when modal closed
      const firstMissing = document.querySelector('.missing');
      if (firstMissing) firstMissing.focus();
      hideModal();
    });
  }

  // localStorage save/load
  const STORAGE_KEY = 'V98_RECORD_CABLE_BASE';
  function saveLocal(){
    try{
      const data={};
      document.querySelectorAll('input, textarea, select').forEach(el=>{
        if (el.id) data[el.id]=el.value;
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ts:Date.now(), data}));
    } catch(e){ console.warn('saveLocal', e); }
  }
  function loadLocal(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      const data = parsed.data || {};
      Object.keys(data).forEach(k=>{ if ($(k)) $(k).value = data[k]; });
      computeAll();
    } catch(e){ console.warn('loadLocal', e); }
  }

  // export PDF as a capture of #resultadosSection
  async function exportPdf(){
    if (!window.html2canvas || !window.jspdf) { alert('Librerías de exportación no disponibles'); return; }
    const sec = $('resultadosSection');
    if (!sec) { alert('Sección de resultados no encontrada'); return; }
    try{
      const prevDisplay = [];
      document.querySelectorAll('.tab-section').forEach(sec => { prevDisplay.push(sec.style.display); sec.style.display = (sec.id==='resultadosSection')? '': 'none'; });
      await new Promise(r=>setTimeout(r,200));
      const canvas = await html2canvas(sec, { scale: 2, useCORS: true });
      const imgData = canvas.toDataURL('image/png');
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ unit:'pt', format:'a4', orientation:'portrait' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const imgWidth = pageWidth - 80;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      doc.setFontSize(14);
      doc.text('RESULTADO RECORD DE CABLE DE PERFORACION', 40, 40);
      doc.addImage(imgData, 'PNG', 40, 80, imgWidth, imgHeight);
      document.querySelectorAll('.tab-section').forEach((s,i)=> s.style.display = prevDisplay[i]);
      doc.save(`Record_Cable_${(new Date()).toISOString().slice(0,10)}.pdf`);
    } catch(err){
      console.error(err);
      alert('Error al generar PDF: ' + (err.message || err));
    }
  }

  // export Excel - includes fields and results
  function exportExcel(){
    if (!window.XLSX){ alert('Librería XLSX no cargada'); return; }
    const now = new Date();
    const filename = `Record_Cable_${now.toISOString().slice(0,10)}.xlsx`;
    const rows = [
      ['Campo','Valor'],
      ['Equipo', $('equipoNombre')?.value || ''],
      ['Capacidad (HP)', $('out_capacidad')?.textContent || ''],
      ['Peso block+top drive (kg)', $('out_m')?.textContent || ''],
      ['Diámetro cable (in)', $('out_diam_cable')?.textContent || ''],
      ['Diámetro tambor (in)', $('out_diam_tambor')?.textContent || ''],
      ['Perímetro malacate (m)', $('out_perimetro')?.textContent || ''],
      [],
      ['--- Cálculos ---', ''],
      ['F.f', $('ff')?.textContent || ''],
      ['Peso ajustado (kg/m)', $('peso_ajustado')?.textContent || ''],
      ['Constante C', $('const_c')?.textContent || ''],
      ['TVR1 (Ton-km)', $('tvr1')?.textContent || ''],
      ['Viaje sencillo (Ton-km)', $('viaje_sencillo')?.textContent || ''],
      ['TVR2 (Ton-km)', $('tvr2')?.textContent || ''],
      ['TP (no repasa)', $('tp_nr')?.textContent || ''],
      ['TP (repasa)', $('tp_repasa')?.textContent || ''],
      ['TTF redondo (Ton-km)', $('ttf')?.textContent || ''],
      ['TTF sencillo (Ton-km)', $('ttf_sencillo')?.textContent || ''],
      ['TTR (Ton-km)', $('ttr')?.textContent || ''],
      [],
      ['--- Datos adicionales ---',''],
      ['Long. cable cortado (m)', $('long_cable_cortado')?.value || ''],
      ['Long. cable deslizado (m)', $('long_cable_deslizado')?.value || ''],
      ['Ton-km antes del corte', $('tonkm_antes')?.value || ''],
      ['Ton-km despues del corte', $('tonkm_despues')?.value || ''],
      ['Lubrico el cable', $('lubrico_cable')?.value || ''],
      ['Torque malacate (lb-ft)', $('torque_malacate')?.value || ''],
      ['Torque linea muerta (lb-ft)', $('torque_linea_muerta')?.value || ''],
      [],
      ['Ultima operacion antes del corte', $('ultima_operacion')?.value || ''],
      ['Responsable', $('nombre_responsable')?.value || ''],
      ['Firma', $('firma_responsable')?.value || '']
    ];
    try{
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, 'RecordCable');
      XLSX.writeFile(wb, filename);
    } catch(e){ console.error(e); alert('Error generando Excel: ' + e.message); }
  }

  // reset
  function resetAll(){
    if (!confirm('¿Resetear todos los valores?')) return;
    document.querySelectorAll('input, textarea, select').forEach(el=>{ if (el.id) el.value=''; el.classList.remove('missing'); });
    localStorage.removeItem(STORAGE_KEY);
    computeAll();
  }

  // wire up everything
  function init(){
    attachInputs();
    initTabs();
    initDescriptions();
    loadLocal();

    // attach generic listeners
    $('exportPdfBtn')?.addEventListener('click', exportPdf);
    $('exportExcelBtn')?.addEventListener('click', exportExcel);
    $('resetBtn')?.addEventListener('click', resetAll);

    // run compute frequently to keep UI reactive
    computeAll();
    setInterval(computeAll, 700);
    setInterval(saveLocal, 3000);
  }

  // DOM ready
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

})();
