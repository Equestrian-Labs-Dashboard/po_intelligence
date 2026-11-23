(() => {
  const $ = (id) => document.getElementById(id);
  const encoder = new TextEncoder();
  const demoPOs = [
    { store:'corro', poId: 'PO-4826', orderedAt: '2026-11-18', vendor: 'Northwind Tack Co.', status: 'Submitted', lines: [
      { sku: 'BLK-ALP-COB', product: 'Alpine Turnout Blanket', variant: 'Blue · Cob', quantity: 420 },
      { sku: 'BLK-ALP-FUL', product: 'Alpine Turnout Blanket', variant: 'Blue · Full', quantity: 180 },
      { sku: 'WRP-FLE-COB', product: 'Fleece Stable Wrap', variant: 'Charcoal · Cob', quantity: 70 },
      { sku: 'LEA-CARE-01', product: 'Leather Care Kit', variant: 'One size', quantity: 40 }
    ]},
    { store:'cavali', poId: 'PO-4819', orderedAt: '2026-11-12', vendor: 'Cedar Ridge Supply', status: 'Submitted', lines: [
      { sku: 'GLO-THERM-M', product: 'Thermal Riding Gloves', variant: 'Black · M', quantity: 220 },
      { sku: 'GLO-THERM-L', product: 'Thermal Riding Gloves', variant: 'Black · L', quantity: 190 }
    ]},
    { store:'corro', poId: 'PO-4807', orderedAt: '2026-11-04', vendor: 'Prairie Equestrian', status: 'Draft', lines: [
      { sku: 'HAL-CLASS-COB', product: 'Classic Nylon Halter', variant: 'Navy · Cob', quantity: 280 },
      { sku: 'HAL-CLASS-FUL', product: 'Classic Nylon Halter', variant: 'Navy · Full', quantity: 240 }
    ]}
  ];
  const demoTotals = [
    { store:'corro', vendor:'Northwind Tack Co.', sku:'BLK-ALP-COB', variant:'Blue · Cob', totals:{2025:150,2024:120}, stock:115 },
    { store:'corro', vendor:'Northwind Tack Co.', sku:'BLK-ALP-FUL', variant:'Blue · Full', totals:{2025:230,2024:250}, stock:70 },
    { store:'corro', vendor:'Northwind Tack Co.', sku:'WRP-FLE-COB', variant:'Charcoal · Cob', totals:{2025:65,2024:75}, stock:18 },
    { store:'corro', vendor:'Northwind Tack Co.', sku:'LEA-CARE-01', variant:'One size', totals:{2025:95,2024:85}, stock:31 },
    { store:'corro', vendor:'Northwind Tack Co.', sku:'BLK-ALP-ROS', variant:'Rose · Cob', totals:{2025:190,2024:150}, stock:12 },
    { store:'cavali', vendor:'Cedar Ridge Supply', sku:'GLO-THERM-M', variant:'Black · M', totals:{2025:300,2024:260}, stock:125 },
    { store:'cavali', vendor:'Cedar Ridge Supply', sku:'GLO-THERM-L', variant:'Black · L', totals:{2025:180,2024:170}, stock:22 },
    { store:'corro', vendor:'Prairie Equestrian', sku:'HAL-CLASS-COB', variant:'Navy · Cob', totals:{2025:210,2024:190}, stock:90 },
    { store:'corro', vendor:'Prairie Equestrian', sku:'HAL-CLASS-FUL', variant:'Navy · Full', totals:{2025:310,2024:280}, stock:65 }
  ];
  const monthWeights = [0.05,0.05,0.06,0.07,0.08,0.08,0.08,0.08,0.1,0.12,0.12,0.11];
  const demoSales = demoTotals.flatMap(item => Object.entries(item.totals).flatMap(([year,total]) => {
    let assigned = 0;
    return monthWeights.map((weight,index) => {
      const units = index === 11 ? total - assigned : Math.round(total * weight);
      assigned += units;
      return { store:item.store, month:`${year}-${String(index+1).padStart(2,'0')}`, vendor:item.vendor, sku:item.sku, variant:item.variant, units };
    });
  }));
  const demoStock = demoTotals.map(item => ({store:item.store,vendor:item.vendor,sku:item.sku,variant:item.variant,onHand:item.stock}));
  let state = { orders: structuredClone(demoPOs), sales: demoSales, stock: demoStock, demo:{po:true,sales:true,stock:true}, loaded:{po:false,sales:false,stock:false}, started:false, storeFilter:'all', evidence:[], decisions:{}, risksOnly:false };
  const seasonMonths = {calendar:[1,12], 'oct-sep':[10,9], 'apr-mar':[4,3]};
  const normalize = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g,' ');
  const normalizeStore = value => {const s=normalize(value).replace(/[^a-z]/g,'');return s.includes('corro')?'corro':s.includes('cavali')||s.includes('cavalli')?'cavali':'';};
  const storeName = value => value==='corro'?'Corro':value==='cavali'?'Cavali':'Unknown store';
  const display = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const keyOf = row => [normalizeStore(row.store),normalize(row.vendor),normalize(row.sku),normalize(row.variant || `${row.color || ''} ${row.size || ''}`)].join('|');
  const number = value => value === null || value === undefined ? '—' : new Intl.NumberFormat('en-US',{maximumFractionDigits:0}).format(value);

  function csvRows(text) {
    const rows=[];let row=[],field='',quoted=false;
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
      else if(c===','&&!quoted){row.push(field);field='';}
      else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(v=>v.trim()))rows.push(row);row=[];field='';}
      else field+=c;
    }
    if(quoted)throw Error('CSV with a quote that was not closed.');
    row.push(field);if(row.some(v=>v.trim()))rows.push(row);
    const headers=(rows.shift()||[]).map(v=>v.replace(/^\uFEFF/,'').trim().toLowerCase().replace(/[\s-]+/g,'_'));
    if(!headers.length)throw Error('The CSV has no column header.');
    if(new Set(headers).size!==headers.length)throw Error('The CSV has duplicate column names.');
    return rows.map((values,index)=>{if(values.length!==headers.length)throw Error(`Row ${index+2} has a different number of columns.`);return Object.fromEntries(headers.map((h,i)=>[h,values[i].trim()]));});
  }
  function readRows(raw) {
    const trimmed=raw.trim();
    const rows=trimmed.startsWith('[')?JSON.parse(trimmed):csvRows(raw);
    if(!Array.isArray(rows)||!rows.length)throw Error('The file has no data rows.');
    return rows;
  }
  function required(row, ...names) { for(const name of names){if(row[name] !== undefined && String(row[name]).trim() !== '') return row[name];} return ''; }
  function parseDate(value) { const text=String(value||'').trim();if(!/^\d{4}-\d{2}-\d{2}$/.test(text))return null;const date=new Date(`${text}T00:00:00Z`);return !Number.isNaN(date.valueOf())&&date.toISOString().slice(0,10)===text?text:null; }
  function importOrders(rows) {
    const parsed=rows.map((row,index)=>{
      const poId=String(required(row,'po_id','poid','po_number','po')).trim();
      const store=normalizeStore(required(row,'store','shop','shop_name','brand'));
      const orderedAt=parseDate(required(row,'ordered_at','orderedat','order_date','date'));
      const vendor=String(required(row,'vendor','supplier')).trim();
      const sku=String(required(row,'sku','variant_sku')).trim();
      const quantity=Number(required(row,'quantity','ordered_quantity','units'));
      if(!store||!poId||!orderedAt||!vendor||!sku||!Number.isInteger(quantity)||quantity<=0)throw Error(`P.O. row ${index+2}: use store (Corro/Cavali), po_id, ordered_at (YYYY-MM-DD), vendor, sku and a positive whole quantity.`);
      return {store,poId,orderedAt,vendor,status:String(required(row,'status')||'Imported'),line:{sku,product:String(required(row,'product','product_title')),variant:String(required(row,'variant','color_size')),color:String(required(row,'color')),size:String(required(row,'size')),quantity}};
    });
    const groups=new Map();
    parsed.forEach(({store,poId,orderedAt,vendor,status,line})=>{
      const key=`${store}|${normalize(poId)}`;
      if(!groups.has(key))groups.set(key,{store,poId,orderedAt,vendor,status,lines:[]});
      const group=groups.get(key);
      if(group.orderedAt!==orderedAt||normalize(group.vendor)!==normalize(vendor))throw Error(`${poId}: keep one date and vendor for all its lines.`);
      group.lines.push(line);
    });
    return [...groups.values()].sort((a,b)=>b.orderedAt.localeCompare(a.orderedAt));
  }
  function importSales(rows) {
    return rows.map((row,index)=>{
      const store=normalizeStore(required(row,'store','shop','shop_name','brand'));
      const month=String(required(row,'month','year_month','period')).slice(0,7);
      const vendor=String(required(row,'vendor','supplier')).trim(),sku=String(required(row,'sku','variant_sku')).trim();
      const rawUnits=required(row,'units','quantity','net_units'),units=Number(rawUnits);
      if(!store||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!vendor||!sku||String(rawUnits).trim()===''||!Number.isFinite(units)||units<0)throw Error(`Sales row ${index+2}: use store (Corro/Cavali), month (YYYY-MM), vendor, sku and non-negative units.`);
      return {store,month,vendor,sku,variant:String(required(row,'variant','color_size')),color:String(required(row,'color')),size:String(required(row,'size')),units};
    });
  }
  function importStock(rows) {
    return rows.map((row,index)=>{
      const store=normalizeStore(required(row,'store','shop','shop_name','brand'));
      const vendor=String(required(row,'vendor','supplier')).trim(),sku=String(required(row,'sku','variant_sku')).trim();
      const rawOnHand=required(row,'on_hand','onhand','available','quantity'),onHand=Number(rawOnHand);
      if(!store||!vendor||!sku||String(rawOnHand).trim()===''||!Number.isFinite(onHand))throw Error(`Inventory row ${index+2}: use store (Corro/Cavali), vendor, sku and on_hand.`);
      return {store,vendor,sku,variant:String(required(row,'variant','color_size')),color:String(required(row,'color')),size:String(required(row,'size')),onHand};
    });
  }
  function getPeriods(order) {
    const y=Number(order.orderedAt.slice(0,4)),[startMonth,endMonth]=seasonMonths[$('seasonSelect').value]||[1,12];
    const periods=[];let year=y-1;
    for(let guard=0;guard<6&&periods.length<2;guard++,year--){
      const endYear=endMonth<startMonth?year+1:year;
      const endDate=new Date(Date.UTC(endYear,endMonth,0)).toISOString().slice(0,10);
      if(endDate<order.orderedAt){const start=`${year}-${String(startMonth).padStart(2,'0')}-01`;periods.push({year,start,end:endDate});}
    }
    return periods;
  }
  function monthsBetween(start,end){
    const months=[];const date=new Date(`${start}T00:00:00Z`),last=new Date(`${end}T00:00:00Z`);
    while(date<=last){months.push(date.toISOString().slice(0,7));date.setUTCMonth(date.getUTCMonth()+1);}
    return months;
  }
  function analyze(order) {
    const periods=getPeriods(order).map(period=>({...period,months:monthsBetween(period.start,period.end)}));
    const coveredMonths=new Set(state.sales.filter(row=>row.store===order.store).map(row=>String(row.month).slice(0,7)));
    for(const period of periods)period.complete=period.months.every(month=>coveredMonths.has(month));
    const salesMap=new Map();
    for(const row of state.sales){
      const month=String(row.month).slice(0,7),key=keyOf(row);
      if(!salesMap.has(key))salesMap.set(key,new Map());
      const monthly=salesMap.get(key);monthly.set(month,(monthly.get(month)||0)+(Number(row.units)||0));
    }
    const stockMap=new Map();for(const row of state.stock)stockMap.set(keyOf(row),(stockMap.get(keyOf(row))||0)+(Number(row.onHand)||0));
    const grouped=new Map();
    for(const line of order.lines){const row={...line,vendor:order.vendor,store:order.store};const k=keyOf(row);if(!grouped.has(k))grouped.set(k,{...row,quantity:0});grouped.get(k).quantity+=Number(line.quantity)||0;}
    const lines=[...grouped.values()].map(line=>{
      const key=keyOf(line),monthly=salesMap.get(key),years=periods.map(p=>p.complete?p.months.reduce((sum,month)=>sum+(monthly?.get(month)||0),0):null),available=years.filter(v=>v!==null);
      const average=available.length?available.reduce((sum,v)=>sum+v,0)/available.length:null;
      const stock=stockMap.has(key)?stockMap.get(key):null;
      const otherOpenUnits=state.orders.filter(other=>orderKey(other)!==orderKey(order)&&!/^(cancelled|canceled|void|closed|received|complete|completed)$/i.test(other.status||'')).reduce((sum,other)=>sum+other.lines.filter(candidate=>keyOf({...candidate,vendor:other.vendor,store:other.store})===key).reduce((lineSum,candidate)=>lineSum+(Number(candidate.quantity)||0),0),0);
      const totalSupply=stock===null?null:stock+line.quantity+otherOpenUnits;
      const delta=average&&average>0?(line.quantity/average-1)*100:null;
      let status='In range',kind='risk-ok';
      if(average===null){status='History missing';kind='risk-stock';}
      else if(average===0){status='No prior sales';kind='risk-stock';}
      else if(delta>=50){status='Above demand';kind='risk-high';}
      else if(totalSupply!==null&&totalSupply>average*1.5){status='High total supply';kind='risk-stock';}
      else if(delta<=-25){status='Below demand';kind='risk-low';}
      return {...line,periods,years,average,stock,otherOpenUnits,totalSupply,delta,status,kind};
    });
    const variants=new Set(lines.map(keyOf));
    const omitted=state.sales.filter(row=>row.store===order.store&&normalize(row.vendor)===normalize(order.vendor)&&!variants.has(keyOf(row)));
    const omittedSums=new Map();
    for(const row of omitted){const key=keyOf(row);if(!omittedSums.has(key))omittedSums.set(key,{...row});}
    const omittedItems=[...omittedSums.values()].map(item=>{const monthly=salesMap.get(keyOf(item));const values=periods.map(p=>p.complete?p.months.reduce((sum,month)=>sum+(monthly?.get(month)||0),0):null).filter(v=>v!==null);return {...item,average:values.length?values.reduce((a,b)=>a+b,0)/values.length:0,stock:stockMap.get(keyOf(item))??null};}).filter(r=>r.average>0).sort((a,b)=>b.average-a.average).slice(0,4);
    return {order,periods,lines,omittedItems,totalUnits:lines.reduce((sum,r)=>sum+r.quantity,0),reviewCount:lines.filter(r=>r.kind!=='risk-ok').length,aboveCount:lines.filter(r=>r.status==='Above demand'||r.status==='High total supply').length};
  }
  function activeReport(){const order=visibleOrders().find(o=>orderKey(o)===$('poSelect').value)||visibleOrders()[0];return order?analyze(order):null;}
  function sourceLabel(kind){
    const el=$(kind==='po'?'poSourceState':kind==='sales'?'salesSourceState':'stockSourceState');
    const rows=kind==='po'?state.orders:kind==='sales'?state.sales:state.stock;
    const totals=['corro','cavali'].map(store=>{
      const matching=rows.filter(row=>row.store===store);
      const count=kind==='sales'?new Set(matching.map(row=>row.month)).size:matching.length;
      const unit=kind==='sales'?'months':kind==='po'?'P.O.s':'rows';
      return `${storeName(store)} ${count} ${unit}`;
    });
    if(state.demo[kind])el.textContent=`${totals.join(' · ')} · demo`;
    else if(state.loaded[kind])el.textContent=`${totals.join(' · ')} · session`;
    else el.textContent='No file imported';
  }
  function updateSourceStatus(){
    const allDemo=Object.values(state.demo).every(Boolean);
    const bothStoresLoaded=['po','sales','stock'].every(kind=>{
      const rows=kind==='po'?state.orders:kind==='sales'?state.sales:state.stock;
      return ['corro','cavali'].every(store=>rows.some(row=>row.store===store));
    });
    const allLoaded=Object.values(state.loaded).every(Boolean)&&bothStoresLoaded;
    $('dataMode').textContent=allDemo?'DEMO DATA':allLoaded?'IMPORT SESSION':'PARTIAL DATA';
    $('sourceStatus').textContent=allDemo?'Demo':allLoaded?'Loaded':'Partial';
    document.querySelector('.source-status i').style.background=allDemo?'#d99d4c':allLoaded?'#71a37b':'#d99d4c';
    $('lastUpdated').textContent=allDemo?'Illustrative data only · not connected to BILL or Shopify':allLoaded?'Imported files held in this browser session':'Import the other source files to complete the review';
    for(const kind of ['po','sales','stock'])sourceLabel(kind);
  }
  const orderKey=order=>`${order.store}|${order.poId}`;
  function visibleOrders(){return state.orders.filter(order=>state.storeFilter==='all'||order.store===state.storeFilter);}
  function renderOrders(){
    const select=$('poSelect'),current=select.value;
    const available=visibleOrders();
    select.innerHTML=available.map((order,index)=>`<option value="${display(orderKey(order))}">${index<3?'Recent · ':''}${storeName(order.store)} · ${display(order.poId)} · ${display(order.orderedAt)} · ${display(order.vendor)}</option>`).join('');
    if(available.some(order=>orderKey(order)===current))select.value=current;
    else if(available.length)select.value=orderKey(available[0]);
    $('ordersCount').textContent=String(available.length).padStart(2,'0');$('navCount').textContent=available.length;
  }
  function priorityText(line){
    const average=line.average===null?'no comparable history':`${number(line.average)} units average`;
    if(line.status==='Above demand')return {title:`${line.sku} · ${line.variant}`,detail:`${number(line.quantity)} ordered vs ${average} · ${line.delta===null?'':`+${Math.round(line.delta)}%`}`};
    if(line.status==='High total supply')return {title:`${line.sku} · stock exposure`,detail:`${number(line.stock)} on hand + ${number(line.quantity)} in this P.O. + ${number(line.otherOpenUnits)} in other open P.O.s vs ${average}`};
    if(line.status==='Below demand')return {title:`${line.sku} · below recent demand`,detail:`${number(line.quantity)} ordered vs ${average}`};
    return {title:`${line.sku} · check source coverage`,detail:'This line needs a verified SKU match or historical data.'};
  }
  function brief(report){
    const periodNames=report.periods.map(p=>`${p.start}–${p.end} ${p.complete?'complete':'incomplete'}`).join(' · ');
    const notes=report.lines.filter(r=>r.kind!=='risk-ok').slice(0,5).map(r=>{const p=priorityText(r);return `• ${p.title}: ${p.detail}.`;});
    const omitted=report.omittedItems.slice(0,2).map(r=>`• Not in this P.O.: ${r.sku} ${r.variant} · ${number(r.average)} average units in the comparison seasons.`);
    const evidence=state.evidence.filter(item=>item.poKey===orderKey(report.order)).map(item=>`• Market evidence · ${item.type} · checked ${item.checkedAt}: ${item.text} (${item.url})`);
    const decision=state.decisions[orderKey(report.order)]||{status:'reviewing',note:''};
    const decisionLabel={reviewing:'Needs review',approved:'Approved as submitted',adjust:'Adjust quantities',hold:'Hold for follow-up'}[decision.status]||'Needs review';
    return [`${storeName(report.order.store)} · ${report.order.poId} · ${report.order.orderedAt} · ${report.order.vendor}`,
      `${report.lines.length} variants · ${number(report.totalUnits)} units · ${report.reviewCount} lines to review.`,
      `Comparison: ${periodNames||'historical coverage unavailable'} (${report.periods.filter(p=>p.complete).length}/2 complete seasons). Current stock is the latest supplied snapshot.`,
      ...notes,...omitted,...evidence,`Manager decision: ${decisionLabel}${decision.note?` · ${decision.note}`:''}`,'Confirm the other open P.O.s and planned growth before finalizing quantities.'].join('\n');
  }
  function render(){
    updateSourceStatus();
    if(!visibleOrders().length){
      $('metricOrders').textContent='00';$('metricReview').textContent='awaiting P.O. import';$('metricUnits').textContent='—';$('metricLines').textContent='no selected order';$('metricAbove').textContent='00';$('metricCoverage').innerHTML='0<span class="metric-suffix">/2</span>';
      $('ordersCount').textContent='00';$('navCount').textContent='0';
      $('comparisonRows').innerHTML=`<tr><td colspan="9" class="empty-row">${state.orders.length?'No P.O. in this store. Select All stores or import a matching P.O.':'Import a P.O. file to begin the review.'}</td></tr>`;
      $('executiveSummary').textContent='Add a P.O. export, Shopify sales history and the latest inventory snapshot to create a grounded review.';
      $('priorityList').innerHTML='';$('omittedTitle').textContent='Waiting for a P.O.';$('omittedCopy').textContent='Historical variants will appear here when the order and sales files are loaded.';$('omittedSource').textContent='No comparison available';
      $('saveDecisionStatus').textContent='';
      $('exportBrief').disabled=true;$('copyBrief').disabled=true;$('downloadLines').disabled=true;return;
    }
    const report=activeReport();if(!report)return;
    const [p0,p1]=report.periods;
    $('metricOrders').textContent=String(visibleOrders().length).padStart(2,'0');
    $('metricReview').textContent=`${report.reviewCount} need a look`;$('metricUnits').textContent=number(report.totalUnits);
    $('metricLines').textContent=`${report.lines.length} line items`;$('metricAbove').textContent=String(report.aboveCount).padStart(2,'0');
    $('metricCoverage').innerHTML=`${report.periods.filter(p=>p.complete).length}<span class="metric-suffix">/2</span>`;
    $('comparisonSubtitle').textContent=`${storeName(report.order.store)} · ${report.order.vendor} · quantities against ${p0?.year??'—'} and ${p1?.year??'—'} by SKU and variant`;
    $('season0Heading').textContent=p0?.complete?`SEASON ${p0.year}`:`${p0?.year??'SEASON'} · INCOMPLETE`;
    $('season1Heading').textContent=p1?.complete?`SEASON ${p1.year}`:`${p1?.year??'SEASON'} · INCOMPLETE`;
    const visible=state.risksOnly?report.lines.filter(r=>r.kind!=='risk-ok'):report.lines;
    $('comparisonRows').innerHTML=visible.length?visible.map(line=>{
      const delta=line.delta===null?'—':`${line.delta>=0?'+':''}${Math.round(line.delta)}%`;
      const arrow=line.delta===null?'':line.delta>=0?'↗':'↘';
      const variant=line.variant||[line.color,line.size].filter(Boolean).join(' · ')||'Variant not specified';
      return `<tr><td class="product-cell"><span class="product-name">${display(line.product||line.sku)}</span><span class="product-meta">${display(line.sku)} · ${display(line.vendor)}</span><span class="product-variant">${display(variant)}</span></td><td>${number(line.quantity)}</td><td>${number(line.years[0])}</td><td>${number(line.years[1])}</td><td class="avg-value">${number(line.average)}</td><td><span class="change ${line.delta===null?'flat':line.delta>=0?'up':'down'}">${arrow} ${delta}</span></td><td>${number(line.stock)}</td><td>${number(line.otherOpenUnits)}</td><td><span class="risk-tag ${line.kind}">${display(line.status)}</span></td></tr>`;
    }).join(''):'<tr><td colspan="9" class="empty-row">No flagged lines for this P.O.</td></tr>';
    $('executiveSummary').innerHTML=`<strong>${storeName(report.order.store)} · ${display(report.order.poId)}</strong> includes ${number(report.totalUnits)} units across ${report.lines.length} variants. ${report.reviewCount?`${report.reviewCount} lines need a second look.`:'The loaded lines are within the review range.'} Historical coverage: ${report.periods.filter(p=>p.complete).length}/2 complete seasons (${p0?.year??'—'} and ${p1?.year??'—'}).`;
    const flagged=report.lines.filter(r=>r.kind!=='risk-ok').slice(0,3);
    $('priorityList').innerHTML=flagged.length?flagged.map((line,index)=>{const p=priorityText(line);return `<div class="priority-item"><span class="priority-number">0${index+1}</span><span><strong>${display(p.title)}</strong><small>${display(p.detail)}</small></span></div>`;}).join(''):'<div class="priority-item"><span class="priority-number">✓</span><span><strong>No flagged lines</strong><small>Review coverage and external signals before approval.</small></span></div>';
    const omitted=report.omittedItems[0];
    $('omittedTitle').textContent=omitted?`${omitted.sku} · variant not ordered`:'No clear variant gap';
    $('omittedCopy').textContent=omitted?`${omitted.variant} averaged ${number(omitted.average)} units in the comparison seasons${omitted.stock===null?'':`; latest stock is ${number(omitted.stock)} units`}. Check whether this variant is covered by another open P.O.`:'No other SKU from this vendor has enough loaded historical demand to surface here.';
    $('omittedSource').textContent=omitted?'Historical sales only · validate with the buying team':'Based on loaded vendor and sales history';
    const savedDecision=state.decisions[orderKey(report.order)]||{status:'reviewing',note:''};$('decisionStatus').value=savedDecision.status;$('decisionNote').value=savedDecision.note;$('saveDecisionStatus').textContent=state.decisions[orderKey(report.order)]?'Saved in this session':'';
    $('signalGrid').innerHTML=renderSignals();
    $('exportBrief').disabled=!report;$('copyBrief').disabled=!report;$('downloadLines').disabled=!report;
  }
  function renderSignals(){
    const kinds=[['Search interest','⌕'],['Vendor promotion','%'],['Competitor offer','⇄'],['Weather','☼']];
    const report=activeReport(),relevant=state.evidence.filter(e=>report&&e.poKey===orderKey(report.order));
    return kinds.map(([name,glyph])=>{const item=relevant.find(e=>e.type===name);return `<article class="signal-card ${item?'has-evidence':''}"><div class="signal-head"><span class="signal-glyph">${glyph}</span>${name}</div><p>${item?display(item.text):'No verified finding yet'}</p>${item?`<small class="signal-date">Checked ${display(item.checkedAt)}</small>`:''}${item&&item.url?`<a href="${display(item.url)}" target="_blank" rel="noopener noreferrer">${display(item.url)}</a>`:''}</article>`;}).join('');
  }
  async function importFile(kind,file){
    if(!file)return;
    if(file.size>5*1024*1024)throw Error('Choose a file under 5 MB.');
    const rows=readRows(await file.text());
    const parsed=kind==='po'?importOrders(rows):kind==='sales'?importSales(rows):importStock(rows);
    if(!state.started){state.orders=[];state.sales=[];state.stock=[];state.demo={po:false,sales:false,stock:false};state.started=true;}
    if(kind==='po')state.orders=parsed;
    if(kind==='sales')state.sales=parsed;
    if(kind==='stock')state.stock=parsed;
    state.loaded[kind]=true;
    renderOrders();
    $('notice').hidden=false;$('notice').innerHTML=`<span class="notice-icon">✓</span><span><strong>${display(file.name)} loaded.</strong> This file is available in the current browser session.</span><button type="button" id="dismissNotice" aria-label="Dismiss">×</button>`;
    bindNotice();render();
  }
  function download(name,text,type='text/csv;charset=utf-8'){
    const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([encoder.encode(text)],{type}));link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  const quote=value=>`"${String(value??'').replaceAll('"','""')}"`;
  function bindNotice(){$('dismissNotice').onclick=()=>{$('notice').hidden=true;};}
  $('poFile').addEventListener('change',event=>importFile('po',event.target.files[0]).catch(error=>alert(error.message)).finally(()=>event.target.value=''));
  $('salesFile').addEventListener('change',event=>importFile('sales',event.target.files[0]).catch(error=>alert(error.message)).finally(()=>event.target.value=''));
  $('stockFile').addEventListener('change',event=>importFile('stock',event.target.files[0]).catch(error=>alert(error.message)).finally(()=>event.target.value=''));
  document.querySelectorAll('[data-import]').forEach(button=>button.addEventListener('click',()=>$(button.dataset.import==='po'?'poFile':button.dataset.import==='sales'?'salesFile':'stockFile').click()));
  $('poSelect').addEventListener('change',render);$('seasonSelect').addEventListener('change',render);
  $('storeFilter').addEventListener('change',()=>{state.storeFilter=$('storeFilter').value;renderOrders();render();});
  $('decisionForm').addEventListener('submit',event=>{event.preventDefault();const report=activeReport();if(!report)return;state.decisions[orderKey(report.order)]={status:$('decisionStatus').value,note:$('decisionNote').value.trim()};$('saveDecisionStatus').textContent='Saved in this session';render();});
  $('focusRisks').addEventListener('click',()=>{state.risksOnly=!state.risksOnly;$('focusRisks').style.background=state.risksOnly?'#eaf2ea':'#fff';render();});
  $('exportBrief').addEventListener('click',()=>{const report=activeReport();if(report)download(`${report.order.poId}-executive-brief.txt`,brief(report),'text/plain;charset=utf-8');});
  $('copyBrief').addEventListener('click',async()=>{const report=activeReport();if(!report)return;try{await navigator.clipboard.writeText(brief(report));$('copyBrief').innerHTML='<span>✓</span> Copied to clipboard';setTimeout(()=>$('copyBrief').innerHTML='<span>▣</span> Copy executive brief',1800);}catch{$('exportBrief').click();}});
  $('downloadLines').addEventListener('click',()=>{const report=activeReport();if(!report)return;const header=['store','po_id','ordered_at','vendor','sku','product','variant','quantity',`season_${report.periods[0]?.year}`,`season_${report.periods[1]?.year}`,'two_season_average','change_percent','on_hand','other_open_po_units','total_supply','review'];const rows=report.lines.map(line=>[report.order.store,report.order.poId,report.order.orderedAt,line.vendor,line.sku,line.product,line.variant,line.quantity,line.years[0],line.years[1],line.average,line.delta,line.stock,line.otherOpenUnits,line.totalSupply,line.status]);download(`${report.order.poId}-comparison.csv`,[header,...rows].map(row=>row.map(quote).join(',')).join('\r\n'));});
  $('getTemplates').addEventListener('click',()=>{
    download('po-intelligence-import-templates.txt',[
      'P.O. IMPORT CSV', 'store,po_id,ordered_at,vendor,sku,product,variant,color,size,quantity,status',
      'corro,PO-0001,2026-11-18,Vendor name,SKU-001,Product name,Blue · Cob,Blue,Cob,120,Submitted',
      'cavali,PO-1001,2026-11-18,Vendor name,SKU-101,Product name,Black · Full,Black,Full,90,Submitted','',
      'SHOPIFY SALES HISTORY CSV (monthly, net units)', 'store,month,vendor,sku,variant,color,size,units',
      'corro,2025-11,Vendor name,SKU-001,Blue · Cob,Blue,Cob,42',
      'cavali,2025-11,Vendor name,SKU-101,Black · Full,Black,Full,38','',
      'SHOPIFY INVENTORY CSV (latest on-hand snapshot)', 'store,vendor,sku,variant,color,size,on_hand',
      'corro,Vendor name,SKU-001,Blue · Cob,Blue,Cob,38',
      'cavali,Vendor name,SKU-101,Black · Full,Black,Full,42','','Use store=corro or store=cavali. Keep at least two complete comparable seasons. Match vendor + SKU + variant within each store; the app never mixes Corro and Cavali.'
    ].join('\r\n'),'text/plain;charset=utf-8');
  });
  $('addEvidenceToggle').addEventListener('click',()=>{$('evidenceForm').hidden=!$('evidenceForm').hidden;$('evidenceText').focus();});
  $('evidenceForm').addEventListener('submit',event=>{
    event.preventDefault();const text=$('evidenceText').value.trim(),url=$('evidenceUrl').value.trim();
    if(!text)return;
    if(url){try{const parsed=new URL(url);if(!['http:','https:'].includes(parsed.protocol))throw Error();}catch{alert('Use a valid http or https source link.');return;}}
    const now=new Date(),checkedAt=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    const report=activeReport();if(!report){alert('Select a P.O. before adding market evidence.');return;}
    state.evidence.unshift({type:$('evidenceType').value,text,url,checkedAt,poKey:orderKey(report.order),store:report.order.store});
    $('evidenceText').value='';$('evidenceUrl').value='';$('evidenceForm').hidden=true;render();
  });
  $('currentDate').textContent=new Intl.DateTimeFormat('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(new Date()).toUpperCase();
  bindNotice();renderOrders();render();
})();
