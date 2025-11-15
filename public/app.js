// Ultra Pro frontend logic
let accounts = [];
let localAccounts = JSON.parse(localStorage.getItem('ultrapro_local_accounts')||'[]');
let state = {labels:[],datasets:[],posts:[]};
let timeChart = null;

function log(msg){ console.log('[UI]',msg); }

async function loadAccounts(){
  try{
    const r = await fetch('/api/accounts');
    const j = await r.json();
    if(j.success && j.accounts.length){
      accounts = j.accounts;
    } else {
      accounts = [];
    }
  }catch(e){
    accounts = [];
    console.warn('Failed /api/accounts', e);
  }
  // merge local accounts (they appear last)
  const sel = document.getElementById('accountSel');
  sel.innerHTML = '';
  accounts.forEach(a => sel.append(new Option(a.name + ' ('+a.id+')', 'srv_'+a.idx)));
  localAccounts.forEach((a,idx)=> sel.append(new Option(a.name + ' (محلي)', 'loc_'+idx)));
  if(sel.options.length) sel.selectedIndex = 0;
}

function parseAccountVal(val){
  if(val.startsWith('srv_')) return {type:'srv', idx: Number(val.split('_')[1])};
  if(val.startsWith('loc_')) return {type:'loc', idx: Number(val.split('_')[1])};
  return null;
}

async function loadInsights(){
  const sel = document.getElementById('accountSel');
  if(!sel.value) return alert('اختر حسابًا أولًا');
  const parsed = parseAccountVal(sel.value);
  document.getElementById('status')?.remove();
  try{
    let data;
    if(parsed.type === 'srv'){
      const idx = parsed.idx;
      const days = Number(document.getElementById('rangeSel').value||30);
      const res = await fetch('/api/insights?account=' + idx + '&days=' + days);
      const j = await res.json();
      if(!j.success) return alert('خطأ في جلب البيانات: '+(j.error||''));
      data = j.data;
    } else {
      // local account: call backend proxies? For now show message
      const acc = localAccounts[parsed.idx];
      // attempt to call Graph API via backend proxy if implemented (/api/proxy?token=...)
      const res = await fetch('/api/insights?account_local=1', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({id: acc.id, token: acc.token, days: Number(document.getElementById('rangeSel').value||30)})});
      const j = await res.json();
      if(!j.success) return alert('لم يتم دعم الحساب المحلي عبر الخادم. خزّن الحساب في متغيرات الخادم لاختبار كامل.');
      data = j.data;
    }
    processMetrics(data);
    await loadPostsForSelected(parsed);
  }catch(e){
    console.error(e);
    alert('فشل جلب البيانات. تأكد من أن الخادم يحتوي على ACCOUNTS أو دعم الحساب المحلي.');
  }
}

function processMetrics(data){
  const labelsSet = new Set();
  const metricMap = {};
  for(const k in data){
    if(data[k] && data[k].data && Array.isArray(data[k].data) && data[k].data.length){
      const values = data[k].data[0].values || [];
      metricMap[k] = values.map(v=> ({date: new Date(v.end_time).toISOString().split('T')[0], value: (typeof v.value === 'object' ? (Array.isArray(v.value)? v.value.reduce((a,b)=>a+Number(b||0),0):0) : Number(v.value||0)) }));
      metricMap[k].forEach(it => labelsSet.add(it.date));
    }
  }
  const labels = Array.from(labelsSet).sort();
  state.labels = labels;
  state.datasets = [];
  for(const k in metricMap){
    const series = labels.map(d => {
      const found = metricMap[k].find(x=>x.date===d);
      return found ? found.value : 0;
    });
    state.datasets.push({label:k,data:series});
  }
  renderKPIs();
  renderChart();
}

function renderKPIs(){
  const sum = arr => arr.reduce((s,x)=>s+(Number(x)||0),0);
  const find = name => (state.datasets.find(d=>d.label.toLowerCase().includes(name))||{data:[]}).data;
  document.getElementById('imp').innerText = sum(find('impression')).toLocaleString();
  document.getElementById('reach').innerText = sum(find('reach')).toLocaleString();
  document.getElementById('eng').innerText = sum(find('engagement')).toLocaleString();
  document.getElementById('clicks').innerText = sum(find('website_click')).toLocaleString();
}

function renderChart(){
  const ctx = document.getElementById('timeChart').getContext('2d');
  if(timeChart) timeChart.destroy();
  const ds = state.datasets.slice(0,3).map((d,i)=>({label:d.label,data:d.data,fill:false,tension:0.3}));
  timeChart = new Chart(ctx,{type:'line',data:{labels:state.labels.map(l=>new Date(l).toLocaleDateString('ar-EG')),datasets:ds},options:{responsive:true,interaction:{mode:'index',intersect:false}}});
}

async function loadPostsForSelected(parsed){
  if(parsed.type === 'srv'){
    const idx = parsed.idx;
    const r = await fetch('/api/media?account=' + idx + '&limit=50');
    const j = await r.json();
    if(!j.success) return;
    const tbody = document.querySelector('#postsTable tbody');
    tbody.innerHTML = '';
    const posts = j.data || [];
    // sort by impressions if available
    posts.sort((a,b)=> (b.impressions||0) - (a.impressions||0));
    const top = posts.slice(0,5);
    const topDiv = document.getElementById('topPosts');
    topDiv.innerHTML = '';
    top.forEach(p=>{
      const div = document.createElement('div');
      div.className = 'item';
      div.innerHTML = `<div style="flex:1"><a href="${p.permalink||'#'}" target="_blank">${(p.caption||'').slice(0,80)}</a><div class="small muted">${p.media_type||''} • ${new Date(p.timestamp||'').toLocaleString()}</div></div><div style="min-width:80px;text-align:center">${(p.impressions||0).toLocaleString()}</div>`;
      topDiv.appendChild(div);
    });
    // fill table
    posts.forEach(p=>{
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${new Date(p.timestamp||'').toLocaleString()}</td><td>${p.id}</td><td>${p.media_type||''}</td><td>${(p.caption||'').slice(0,60)}</td><td>${p.impressions||0}</td><td>${p.reach||0}</td><td>${p.engagement||0}</td>`;
      document.querySelector('#postsTable tbody').appendChild(tr);
    });
  } else {
    alert('المنشورات للحساب المحلي غير مدعومة عبر الواجهة حالياً.');
  }
}

// local accounts modal
document.getElementById('showLocalModal').addEventListener('click', ()=>{ document.getElementById('localModal').classList.remove('hidden'); });
document.getElementById('closeLocal').addEventListener('click', ()=>{ document.getElementById('localModal').classList.add('hidden'); });
document.getElementById('saveLocal').addEventListener('click', ()=>{
  const name = document.getElementById('local_name').value.trim();
  const id = document.getElementById('local_id').value.trim();
  const token = document.getElementById('local_token').value.trim();
  if(!name || !id || !token) return alert('املأ الحقول');
  localAccounts.push({name,id,token});
  localStorage.setItem('ultrapro_local_accounts', JSON.stringify(localAccounts));
  document.getElementById('localModal').classList.add('hidden');
  loadAccounts();
});

// compare
document.getElementById('compareBtn').addEventListener('click', async ()=>{
  const a1 = prompt('اختر index الحساب الأول (رقم):');
  const a2 = prompt('اختر index الحساب الثاني (رقم):');
  if(a1===null||a2===null) return;
  const r = await fetch(`/api/compare?acc1=${a1}&acc2=${a2}`);
  const j = await r.json();
  if(!j.success) return alert('خطأ في المقارنة: '+(j.error||''));
  const buildSeries = (obj)=>{
    const map = {};
    for(const k in obj){
      if(obj[k] && obj[k].data && obj[k].data.length){
        obj[k].data[0].values.forEach(v=>{ const d=new Date(v.end_time).toISOString().split('T')[0]; map[d]=(map[d]||0)+ (typeof v.value==='object' ? (Array.isArray(v.value)? v.value.reduce((a,b)=>a+Number(b||0),0):0) : Number(v.value||0)); });
      }
    }
    return map;
  };
  const s1 = buildSeries(j.compare.a1);
  const s2 = buildSeries(j.compare.a2);
  const labels = Array.from(new Set([...(Object.keys(s1)),...(Object.keys(s2))])).sort();
  state.labels = labels;
  state.datasets = [{label:'acc1',data:labels.map(l=>s1[l]||0)},{label:'acc2',data:labels.map(l=>s2[l]||0)}];
  renderChart();
  alert('انتهت المقارنة — انظر المخطط');
});

// export
document.getElementById('exportBtn').addEventListener('click', ()=>{
  if(!state.labels.length) return alert('لا بيانات للتصدير');
  const wb = XLSX.utils.book_new();
  const header = ['date', ...state.datasets.map(d=>d.label)];
  const aoa = [header];
  for(let i=0;i<state.labels.length;i++){
    const row=[state.labels[i]];
    for(const d of state.datasets) row.push(d.data[i]||0);
    aoa.push(row);
  }
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'Summary');
  const wbout = XLSX.write(wb, {bookType:'xlsx', type:'array'});
  saveAs(new Blob([wbout],{type:'application/octet-stream'}),'ig-ultrapro.xlsx');
});

// init
(async ()=>{
  await loadAccounts();
  if(document.getElementById('accountSel').options.length) document.getElementById('accountSel').selectedIndex = 0;
  try{ await loadInsights(); await loadPostsForSelected(parseAccountVal(document.getElementById('accountSel').value||'srv_0')); }catch(e){ console.warn(e); }
})();
