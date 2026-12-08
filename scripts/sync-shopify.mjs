import fs from 'node:fs/promises';
import path from 'node:path';

const API_VERSION = process.env.SHOPIFY_API_VERSION || '2026-10';
const EXPORT_DIR = path.resolve(process.env.PO_EXPORT_DIR || 'shopify-export');
function boundedInteger(name,fallback,min,max){
  const value=Number(process.env[name]||fallback);
  if(!Number.isInteger(value)||value<min||value>max)throw new Error(`${name} must be an integer between ${min} and ${max}.`);
  return value;
}
const PAGE_SIZE = boundedInteger('SHOPIFYQL_PAGE_SIZE',1000,100,1000);
const MAX_PAGES_PER_MONTH = 100;
const SHOPIFYQL_DELAY_MS = boundedInteger('SHOPIFYQL_MIN_DELAY_MS',6500,6000,70000);
const STORE_ENV = {
  corro: process.env.CORRO_SHOPIFY_STORE,
  cavali: process.env.CAVALI_SHOPIFY_STORE,
};
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const clean = value => String(value ?? '').trim();

for (const key of Object.keys(STORE_ENV)) if (!clean(STORE_ENV[key])) throw new Error(`Missing ${key.toUpperCase()}_SHOPIFY_STORE.`);

function shopDomain(value) {
  const domain = clean(value).replace(/^https?:\/\//i, '').replace(/\/$/, '').toLowerCase();
  const normalized = domain.includes('.') ? domain : `${domain}.myshopify.com`;
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(normalized)) throw new Error(`Expected a Shopify myshopify.com domain, received: ${domain}`);
  return normalized;
}

function localParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(date);
  return Object.fromEntries(parts.map(part => [part.type, part.value]));
}

function priorCompleteMonth(timeZone) {
  const now = new Date(), parts = localParts(now, timeZone), currentMonth = Number(parts.month);
  const year = Number(parts.year) - (currentMonth === 1 ? 1 : 0), month = currentMonth === 1 ? 12 : currentMonth - 1;
  const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  return {year, month, end};
}

function monthsBetween(startYear, throughYear, throughMonth) {
  const result=[];
  for(let year=startYear;year<=throughYear;year++){
    const maxMonth=year===throughYear?throughMonth:12;
    for(let month=1;month<=maxMonth;month++)result.push(`${year}-${String(month).padStart(2,'0')}`);
  }
  return result;
}

async function requestJson(url, options, label) {
  let lastError;
  for(let attempt=1;attempt<=5;attempt++){
    let response;
    try { response=await fetch(url,options); }
    catch(error){lastError=error;if(attempt===5)break;await sleep(attempt*1500);continue;}
    const retryable=response.status===429||response.status>=500;
    if(retryable&&attempt<5){
      const retryAfter=Number(response.headers.get('retry-after'));
      await sleep(Number.isFinite(retryAfter)&&retryAfter>0?retryAfter*1000:attempt*2500);
      continue;
    }
    let body;
    try{body=await response.json();}catch{throw new Error(`${label}: Shopify returned a non-JSON response (HTTP ${response.status}).`);}
    if(!response.ok)throw new Error(`${label}: Shopify returned HTTP ${response.status}: ${JSON.stringify(body.errors||body).slice(0,500)}`);
    return body;
  }
  throw new Error(`${label}: request failed after retries: ${lastError?.message||'rate limit/server error'}`);
}

async function getAccessToken(domain,store) {
  const storeToken=clean(process.env[`${store.toUpperCase()}_SHOPIFY_TOKEN`]);
  if(storeToken){
    console.log(`${domain}: using the configured store token.`);
    return storeToken;
  }
  throw new Error(`Missing ${store.toUpperCase()}_SHOPIFY_TOKEN.`);
}

async function gql(domain, token, query, variables={}) {
  const body=await requestJson(`https://${domain}/admin/api/${API_VERSION}/graphql.json`,{
    method:'POST',
    headers:{'content-type':'application/json','x-shopify-access-token':token},
    body:JSON.stringify({query,variables}),
  },`${domain} Admin GraphQL`);
  if(body.errors?.length)throw new Error(`${domain} GraphQL error: ${body.errors.map(e=>e.message).join(' | ').slice(0,700)}`);
  return body.data;
}

async function shopInfo(domain,token){
  const data=await gql(domain,token,'query StoreInfo { shop { ianaTimezone currencyCode } }');
  const timezone=data?.shop?.ianaTimezone;
  if(!timezone)throw new Error(`${domain}: Shopify did not return the store timezone.`);
  return {timezone,currency:data.shop.currencyCode||''};
}

async function fetchCatalog(store,domain,token){
  const rows=[];let after=null;
  const query=`query ProductVariants($after:String){productVariants(first:100,after:$after){pageInfo{hasNextPage endCursor} nodes{id title sku selectedOptions{name value} product{title vendor status isGiftCard} inventoryItem{id tracked requiresShipping}}}}`;
  do{
    const data=await gql(domain,token,query,{after}),page=data?.productVariants;
    if(!page?.nodes)throw new Error(`${store}: Shopify did not return a product variant page.`);
    for(const variant of page.nodes){
      const product=variant.product||{},options=Object.fromEntries((variant.selectedOptions||[]).map(option=>[clean(option.name).toLowerCase(),clean(option.value)]));
      const optionValues=(variant.selectedOptions||[]).filter(option=>clean(option.name).toLowerCase()!=='title').map(option=>clean(option.value));
      const variantTitle=optionValues.join(' / ')||((variant.title||'')==='Default Title'?'One size':clean(variant.title));
      rows.push({
        store,variantId:clean(variant.id),inventoryItemId:clean(variant.inventoryItem?.id),sku:clean(variant.sku),
        vendor:clean(product.vendor)||'Unknown',product:clean(product.title),variant:variantTitle,
        color:options.color||options.colour||'',size:options.size||'',
        tracked:variant.inventoryItem?.tracked===true,requiresShipping:variant.inventoryItem?.requiresShipping===true,
        active:product.status==='ACTIVE',giftCard:product.isGiftCard===true,
      });
    }
    after=page.pageInfo?.hasNextPage?page.pageInfo.endCursor:null;
    if(page.pageInfo?.hasNextPage&&!after)throw new Error(`${store}: product variant cursor missing; catalog is incomplete.`);
  }while(after);
  console.log(`${store}: catalog read (${rows.length} variants).`);
  return rows;
}

function locationScope(location){
  const fulfillment=location.fulfillmentService;
  const label=[location.name,fulfillment?.handle,fulfillment?.serviceName].join(' ');
  if(/shopify[ -]collective|drop[ -]?ship/i.test(label))return 'supplier';
  return fulfillment?'service':'warehouse';
}

async function fetchLocations(store,domain,token){
  const locations=[];let after=null;
  const query=`query Locations($after:String){locations(first:100,after:$after,includeLegacy:true){pageInfo{hasNextPage endCursor} nodes{id name isActive fulfillmentService{handle serviceName}}}}`;
  do{
    const data=await gql(domain,token,query,{after}),page=data?.locations;
    if(!page?.nodes)throw new Error(`${store}: Shopify locations unavailable.`);
    locations.push(...page.nodes.map(location=>({...location,scope:locationScope(location)})));
    after=page.pageInfo?.hasNextPage?page.pageInfo.endCursor:null;
    if(page.pageInfo?.hasNextPage&&!after)throw new Error(`${store}: location cursor missing.`);
  }while(after);
  const warehouses=locations.filter(location=>location.isActive&&location.scope==='warehouse');
  if(!warehouses.length)throw new Error(`${store}: no active merchant-managed warehouse locations were found.`);
  return {locations,warehouses};
}

async function fetchWarehouseQuantities(store,domain,token,warehouses,catalog){
  const byInventoryItem=new Map(),catalogByVariantId=new Map(catalog.map(item=>[item.variantId,item]));
  const query=`query LocationLevels($id:ID!,$after:String){location(id:$id){inventoryLevels(first:100,after:$after){pageInfo{hasNextPage endCursor} nodes{item{id tracked requiresShipping variant{id}} quantities(names:["on_hand"]){name quantity}}}}}`;
  for(const location of warehouses){
    let after=null;
    do{
      const data=await gql(domain,token,query,{id:location.id,after}),page=data?.location?.inventoryLevels;
      if(!page?.nodes)throw new Error(`${store}: inventory levels unavailable for ${location.name}.`);
      for(const level of page.nodes){
        if(level.item?.tracked===false||level.item?.requiresShipping===false)continue;
        const variantId=clean(level.item?.variant?.id),catalogItem=catalogByVariantId.get(variantId);
        if(!catalogItem||!catalogItem.active||catalogItem.giftCard||!catalogItem.tracked||!catalogItem.requiresShipping)continue;
        const onHand=level.quantities?.find(quantity=>quantity.name==='on_hand')?.quantity;
        if(!Number.isInteger(onHand))throw new Error(`${store}: incomplete on_hand quantity for variant ${variantId}.`);
        byInventoryItem.set(catalogItem.inventoryItemId,(byInventoryItem.get(catalogItem.inventoryItemId)||0)+onHand);
      }
      after=page.pageInfo?.hasNextPage?page.pageInfo.endCursor:null;
      if(page.pageInfo?.hasNextPage&&!after)throw new Error(`${store}: inventory cursor missing for ${location.name}.`);
    }while(after);
    console.log(`${store}: read inventory location ${location.name}.`);
  }
  return catalog.filter(item=>item.sku&&item.active&&item.tracked&&item.requiresShipping&&!item.giftCard).map(item=>({
    store,vendor:item.vendor,sku:item.sku,variant:item.variant,color:item.color,size:item.size,on_hand:byInventoryItem.get(item.inventoryItemId)||0,
  }));
}

function csv(value){return `"${String(value??'').replaceAll('"','""')}"`;}
async function shopifyql(domain,token,queryText){
  await sleep(SHOPIFYQL_DELAY_MS);
  const query=`query ShopifyQL($query:String!){shopifyqlQuery(query:$query){tableData{columns{name} rows} parseErrors parseWarnings}}`;
  const data=await gql(domain,token,query,{query:queryText}),result=data?.shopifyqlQuery;
  if(result?.parseErrors?.length)throw new Error(`${domain} ShopifyQL parse error: ${result.parseErrors.join(' | ')}`);
  if(!Array.isArray(result?.tableData?.rows))throw new Error(`${domain} ShopifyQL returned no rows array; refusing to interpret it as zero sales.`);
  if((result.parseWarnings||[]).some(warning=>/truncat|incomplete|partial result|row limit|maximum.*rows/i.test(JSON.stringify(warning))))throw new Error(`${domain} ShopifyQL returned an incomplete result.`);
  return result.tableData.rows;
}

async function fetchSales(store,domain,token,catalog,timezone){
  const through=priorCompleteMonth(timezone),startYear=through.year-3,months=monthsBetween(startYear,through.year,through.month),catalogById=new Map(catalog.map(item=>[item.variantId,item]));
  const rows=[],coverage=[];
  for(const month of months){
    const [year,monthNumber]=month.split('-').map(Number),start=`${month}-01`,end=new Date(Date.UTC(year,monthNumber,0)).toISOString().slice(0,10);
    const pageFingerprints=new Set();let offset=0,complete=false;
    while(offset<=PAGE_SIZE*MAX_PAGES_PER_MONTH){
      const query=`FROM sales\nSHOW quantity_ordered\nGROUP BY product_variant_id, product_variant_sku, product_vendor, product_title, product_variant_title\nSINCE ${start} UNTIL ${end}\nORDER BY product_variant_id ASC\nLIMIT ${PAGE_SIZE} OFFSET ${offset}`;
      const page=await shopifyql(domain,token,query);
      if(page.length>PAGE_SIZE)throw new Error(`${store} ${month}: ShopifyQL page exceeded ${PAGE_SIZE} rows.`);
      const fingerprint=JSON.stringify(page);
      if(page.length&&pageFingerprints.has(fingerprint))throw new Error(`${store} ${month}: ShopifyQL repeated a page; refusing incomplete history.`);
      pageFingerprints.add(fingerprint);
      for(const row of page){
        const rawId=clean(row.product_variant_id),variantId=/^\d+$/.test(rawId)?`gid://shopify/ProductVariant/${rawId}`:rawId;
        if(!variantId)continue;
        const item=catalogById.get(variantId)||{},units=Number(row.quantity_ordered);
        if(!Number.isSafeInteger(units)||units<0)throw new Error(`${store} ${month}: invalid quantity_ordered for variant ${variantId}.`);
        rows.push({store,month,vendor:clean(row.product_vendor)||item.vendor||'Unknown',sku:clean(row.product_variant_sku)||item.sku,variant:item.variant||clean(row.product_variant_title),color:item.color||'',size:item.size||'',units});
      }
      offset+=page.length;
      if(page.length<PAGE_SIZE){complete=true;break;}
    }
    if(!complete)throw new Error(`${store} ${month}: history exceeded the safe page limit; month is not complete.`);
    coverage.push(month);
    console.log(`${store}: sales ${month} complete (${rows.length} rows collected so far).`);
  }
  return {rows,coverage,through:through.end,start:`${startYear}-01-01`};
}

async function syncStore(store){
  const domain=shopDomain(STORE_ENV[store]),token=await getAccessToken(domain,store),info=await shopInfo(domain,token);
  const catalog=await fetchCatalog(store,domain,token),{locations,warehouses}=await fetchLocations(store,domain,token);
  const stock=await fetchWarehouseQuantities(store,domain,token,warehouses,catalog);
  const sales=await fetchSales(store,domain,token,catalog,info.timezone);
  return {store,domain,timezone:info.timezone,currency:info.currency,catalogCount:catalog.length,
    locations:locations.map(location=>({name:location.name,isActive:location.isActive,scope:location.scope})),
    stock,sales:sales.rows,coverage:sales.coverage,salesStart:sales.start,salesThrough:sales.through};
}

await fs.mkdir(EXPORT_DIR,{recursive:true});
const results=[];
for(const store of ['corro','cavali'])results.push(await syncStore(store));

const salesBundle={format:'po-intelligence-shopify-sales',version:1,generatedAt:new Date().toISOString(),
  coverageByStore:Object.fromEntries(results.map(result=>[result.store,{start:result.salesStart,through:result.salesThrough,completeMonths:result.coverage}])),
  sales:results.flatMap(result=>result.sales)};
const stockRows=results.flatMap(result=>result.stock);
const stockCsv=[['store','vendor','sku','variant','color','size','on_hand'],...stockRows.map(row=>[row.store,row.vendor,row.sku,row.variant,row.color,row.size,row.on_hand])].map(row=>row.map(csv).join(',')).join('\r\n')+'\r\n';
const summary={format:'po-intelligence-shopify-export',version:1,generatedAt:salesBundle.generatedAt,
  stores:results.map(result=>({store:result.store,domain:result.domain,timezone:result.timezone,currency:result.currency,catalogVariants:result.catalogCount,
    salesRows:result.sales.length,salesStart:result.salesStart,salesThrough:result.salesThrough,completeMonths:result.coverage.length,
    locations:result.locations,stockRows:result.stock.length}))};
await fs.writeFile(path.join(EXPORT_DIR,'po-shopify-sales.json'),JSON.stringify(salesBundle));
await fs.writeFile(path.join(EXPORT_DIR,'po-shopify-inventory.csv'),stockCsv);
await fs.writeFile(path.join(EXPORT_DIR,'manifest.json'),JSON.stringify(summary,null,2));
for(const result of results){
  const perStoreSales={format:'po-intelligence-shopify-sales',version:1,generatedAt:salesBundle.generatedAt,
    coverageByStore:{[result.store]:salesBundle.coverageByStore[result.store]},sales:result.sales};
  const perStoreStock=[['store','vendor','sku','variant','color','size','on_hand'],...result.stock.map(row=>[row.store,row.vendor,row.sku,row.variant,row.color,row.size,row.on_hand])]
    .map(row=>row.map(csv).join(',')).join('\r\n')+'\r\n';
  await fs.writeFile(path.join(EXPORT_DIR,`po-shopify-sales-${result.store}.json`),JSON.stringify(perStoreSales));
  await fs.writeFile(path.join(EXPORT_DIR,`po-shopify-inventory-${result.store}.csv`),perStoreStock);
}
console.log(`Complete Corro + Cavali export created in ${EXPORT_DIR}. No access token or customer fields were written to disk.`);
