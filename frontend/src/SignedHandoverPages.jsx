import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const api = async (path, options = {}) => {
  const headers = { ...(options.headers || {}) };
  const token = localStorage.getItem('scms_token');
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
};
const user = () => JSON.parse(localStorage.getItem('scms_user') || 'null');
const stages = {
  store_to_azegaj: 'Store → Azegaj',
  store_to_cooker: 'Store → Cooker',
  store_to_bread: 'Store → Bread Maker',
  azegaj_to_cooker: 'Azegaj → Cooker',
  azegaj_to_bread: 'Azegaj → Bread Maker',
  cooker_to_server: 'Cooker → Server',
  bread_to_server: 'Bread Maker → Server'
};
const when = value => value ? new Date(value).toLocaleString() : '—';
const menuWeekdays = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const menuMeals = ['breakfast','lunch','dinner'];
const assetTeams=[['azegaj','Azegaj Team'],['cooker','Cooker Team'],['bread_maker','Bread Maker Team'],['server','Server Team']];
const teamKey=value=>String(value||'').trim().toLowerCase().replace(/[\s_-]+/g,'');
const assetTeamLabel=value=>value==='unassigned'?'Storekeeper / Unassigned':assetTeams.find(([team])=>teamKey(team)===teamKey(value))?.[1]||value||'—';

export function StoreDashboard({ section = 'stockHistory' }) {
  const [items, setItems] = useState([]);
  const [stockLogs, setStockLogs] = useState([]);
  const [conversions, setConversions] = useState([]);
  const [menuOptions, setMenuOptions] = useState([]);
  const [itemForm, setItemForm] = useState({ item_name: '', unit: 'kg', quantity: 0, min_alert_level: 10, category: 'general' });
  const [issueForm, setIssueForm] = useState({ food_item_id: '', quantity: '', menu_id: '', needs_preparation: false, target_group: 'cooker', student_count: '', notes: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    try {
      const [food, _signed, logs, conversionRows, menuRows] = await Promise.all([
        api('/api/food-items'),
        api('/api/signed-handovers'),
        api('/api/stock/logs'),
        api('/api/food-conversions'),
        api('/api/menus')
      ]);
      setItems(food);
      setStockLogs(logs);
      setConversions(conversionRows);
      setMenuOptions(menuRows);
    } catch (e) {
      setError(e.message);
    }

  };
  useEffect(() => { load(); }, []);

  const addItem = async event => {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      const item = await api('/api/food-items', { method: 'POST', body: JSON.stringify(itemForm) });
      const stockIn = Number(itemForm.quantity);
      if (stockIn > 0) {
        await api('/api/stock/movement', {
          method: 'POST',
          body: JSON.stringify({ food_item_id: item.id, movement_type: 'IN', quantity: stockIn, meal_type: 'general', notes: 'Store Stock IN' })
        });
      }
      setItemForm({ item_name: '', unit: 'kg', quantity: 0, min_alert_level: 10, category: 'general' });
      setNotice('Inventory item saved.');
      await load();
    } catch (e) { setError(e.message); }
  };
  const deleteItem = async item => {
    if (!window.confirm(`Delete ${item.item_name} from inventory? Its stock log history will also be removed.`)) return;
    setError('');
    try {
      await api(`/api/food-items/${item.id}`, { method: 'DELETE' });
      await load();
    } catch (e) { setError(e.message); }
  };
  const issueItem = async event => {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      await api('/api/signed-handovers/issue', {
        method: 'POST',
        body: JSON.stringify(issueForm)
      });
      setIssueForm({ food_item_id: '', quantity: '', menu_id: '', needs_preparation: false, target_group: 'cooker', student_count: '', notes: '' });
      setNotice('Material signed and issued. The receiving team must accept it.');
      await load();
    } catch (e) { setError(e.message); }
  };
  const selectedItem = items.find(item => String(item.id) === String(issueForm.food_item_id));
  const conversionKey=selectedItem?.item_name?.toLowerCase().includes('teff')?'teff':selectedItem?.item_name?.toLowerCase().includes('rice')?'rice':selectedItem?.item_name?.toLowerCase().includes('bread')?'bread':'general';
  const conversion=conversions.find(row=>row.item_key===conversionKey)||{conversion_factor:conversionKey==='teff'?300:conversionKey==='rice'?12:1,output_unit:conversionKey==='teff'?'injera_pieces':conversionKey==='rice'?'servings':'portions'};
  const inputKg=Number(issueForm.quantity||0)*(selectedItem?.unit==='quintal'?100:1);
  const expectedOutput=Math.round(inputKg*Number(conversion.conversion_factor)*100)/100;
  const studentCount=Number(issueForm.student_count||0);
  const lowStockCount = items.filter(item => Number(item.quantity) <= Number(item.min_alert_level)).length;

  return <div className="space-y-6">
    {section==='stockHistory'&&<section>
      <h2 className="mb-4 text-xl font-black">Stock Movement History</h2>
      <div className="card overflow-auto"><table className="table"><thead><tr><th>Date</th><th>Item</th><th>Movement</th><th>Quantity</th><th>Issued to</th><th>Notes</th></tr></thead>
        <tbody>{stockLogs.map(log => <tr key={log.id}><td>{log.log_date?.slice(0,10)}</td><td>{log.item_name}</td><td>{log.movement_type}</td><td>{log.quantity} {log.unit}</td><td>{log.issued_to || '-'}</td><td>{log.notes || '-'}</td></tr>)}</tbody></table></div>
    </section>}
    {section==='issue'&&<section>
      <h2 className="mb-4 text-xl font-black">Issue Material from Store (Stock OUT &amp; Send)</h2>
      <form className="card grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-3" onSubmit={issueItem}>
        <label className="text-sm font-semibold">Item
          <select className="field mt-1" required value={issueForm.food_item_id} onChange={e => setIssueForm({ ...issueForm, food_item_id: e.target.value })}>
            <option value="">Select inventory item</option>
            {items.map(item => <option key={item.id} value={item.id}>{item.item_name} ({item.quantity} {item.unit})</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">Quantity
          <input className="field mt-1" type="number" min="0.01" step="0.01" required value={issueForm.quantity} onChange={e => setIssueForm({ ...issueForm, quantity: e.target.value })}/>
        </label>
        <label className="text-sm font-semibold">Unit
          <input className="field mt-1" readOnly value={selectedItem?.unit || ''} placeholder="Selected item's unit"/>
        </label>
        <label className="text-sm font-semibold">Student Count
          <input className="field mt-1" type="number" min="0" value={issueForm.student_count} onChange={e => setIssueForm({ ...issueForm, student_count: e.target.value })} placeholder="Expected students"/>
        </label>
        <label className="text-sm font-semibold">Meal / Week Reference
          <select className="field mt-1" required value={issueForm.menu_id} onChange={e => setIssueForm({ ...issueForm, menu_id: e.target.value })}>
            <option value="">Select planned menu</option>
            {menuOptions.map(menu => <option key={menu.id} value={menu.id}>{menu.day_of_week} · {menu.meal_type[0].toUpperCase()+menu.meal_type.slice(1)} · {menu.dish_name}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 self-end rounded-lg border p-3">
          <input type="checkbox" checked={issueForm.needs_preparation} onChange={e => setIssueForm({ ...issueForm, needs_preparation: e.target.checked, target_group: e.target.checked ? 'azegaj' : 'cooker' })}/>
          Needs preparation? (raw grain / pulses)
        </label>
        <label className="text-sm font-semibold">Send to
          <select className="field mt-1" disabled={issueForm.needs_preparation} value={issueForm.needs_preparation ? 'azegaj' : issueForm.target_group} onChange={e => setIssueForm({ ...issueForm, target_group: e.target.value })}>
            {issueForm.needs_preparation ? <option value="azegaj">Azegaj Team Leader</option> : <>
              <option value="cooker">Cooker Team Leader</option>
              <option value="bread_maker">Bread Maker Team Leader</option>
            </>}
          </select>
        </label>
        <label className="text-sm font-semibold md:col-span-2 xl:col-span-3">Issue notes
          <input className="field mt-1" value={issueForm.notes} onChange={e => setIssueForm({ ...issueForm, notes: e.target.value })} placeholder="Optional preparation or delivery notes"/>
        </label>
        <button className="btn btn-primary md:col-span-2 xl:col-span-3">Sign &amp; Issue</button>
      </form>
      {selectedItem&&<div className="mt-3 grid gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm md:grid-cols-4">
        <div><b>Input</b><p>{issueForm.quantity||0} {selectedItem.unit}</p></div>
        <div><b>Expected Output</b><p>{expectedOutput} {conversion.output_unit?.replaceAll('_',' ')}</p></div>
        <div><b>Students</b><p>{studentCount||0}</p></div>
        <div><b>Per Student</b><p>{studentCount?Math.round(expectedOutput*10000/studentCount)/10000:'—'} {conversion.output_unit?.replaceAll('_',' ')}</p></div>
      </div>}
      {error && <p className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
      {notice && <p className="mt-2 text-sm font-semibold text-green-700">{notice}</p>}
    </section>}

    {section==='inventory'&&<section>
      <h2 className="mb-4 text-xl font-black">Current Inventory</h2>
      <form className="card mb-4 grid gap-3 p-4 md:grid-cols-6" onSubmit={addItem}>
        <input className="field" required placeholder="Item name" value={itemForm.item_name} onChange={e => setItemForm({ ...itemForm, item_name: e.target.value })}/>
        <select className="field" value={itemForm.unit} onChange={e => setItemForm({ ...itemForm, unit: e.target.value })}><option>kg</option><option>liter</option><option>quintal</option><option>piece</option></select>
        <select className="field" value={itemForm.category} onChange={e => setItemForm({ ...itemForm, category: e.target.value })}><option value="general">General</option><option value="raw_needs_prep">Raw / Needs preparation</option><option value="ready_ingredient">Ready ingredient</option><option value="prepared_ingredient">Prepared ingredient</option><option value="cooked_food">Cooked food</option></select>
        <input className="field" type="number" min="0" step="0.01" value={itemForm.quantity} onChange={e => setItemForm({ ...itemForm, quantity: e.target.value })} aria-label="Stock IN quantity"/>
        <input className="field" type="number" min="0" step="0.01" value={itemForm.min_alert_level} onChange={e => setItemForm({ ...itemForm, min_alert_level: e.target.value })} aria-label="Low stock alert"/>
        <button className="btn btn-primary">Add / Update</button>
      </form>
      {lowStockCount > 0 && <p className="mb-3 rounded-lg bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{lowStockCount} inventory item(s) are at or below their low-stock alert level.</p>}
      <div className="card overflow-auto"><table className="table"><thead><tr><th>Item</th><th>Category</th><th>Quantity</th><th>Unit</th><th>Low-stock alert</th><th/></tr></thead>
        <tbody>{items.map(item => <tr key={item.id}>
          <td>{item.item_name}</td><td>{item.category || 'general'}</td><td className={Number(item.quantity) <= Number(item.min_alert_level) ? 'font-bold text-red-600' : ''}>{item.quantity}</td><td>{item.unit}</td><td>{item.min_alert_level}</td>
          <td><button className="btn text-red-600" type="button" onClick={() => deleteItem(item)}>Delete</button></td>
        </tr>)}</tbody></table></div>
    </section>}
  </div>;
}

export function IssuedMaterialsPage() {
  const [rows,setRows]=useState([]);
  const [error,setError]=useState('');
  useEffect(()=>{
    api('/api/signed-handovers').then(setRows).catch(e=>setError(e.message));
  },[]);
  return <div>
    <h1 className="mb-4 text-2xl font-black">Issued Materials &amp; Signatures</h1>
    {error&&<p className="mb-4 font-semibold text-red-600">{error}</p>}
    <SignedTable rows={rows.filter(row=>row.from_group==='store')}/>
  </div>;
}

export function StoreMenuPlan() {
  const [menus,setMenus]=useState([]);
  const [error,setError]=useState('');
  useEffect(()=>{
    api('/api/menus').then(setMenus).catch(e=>setError(e.message));
  },[]);
  const menuFor=(day,meal)=>menus.find(menu=>menu.day_of_week===day&&menu.meal_type===meal);
  return <div>
    <h1 className="mb-4 text-2xl font-black">Weekly Cafeteria Menu</h1>
    {error&&<p className="mb-4 font-semibold text-red-600">{error}</p>}
    {menus.length===0?<p className="card p-5">No menus are scheduled yet.</p>:<div className="space-y-4">{menuWeekdays.map(day=><section className="card p-4" key={day}>
      <header className="mb-3"><h2 className="text-lg font-black">{day}</h2></header>
      <div className="grid gap-3 sm:grid-cols-3">{menuMeals.map(meal=>{
        const menu=menuFor(day,meal);
        return <article className="rounded-xl border border-slate-200 p-3 dark:border-slate-700" key={meal}>
          <h3 className="font-bold capitalize">{meal}</h3>
          <p className="mt-2 font-semibold">{menu?.dish_name||'Not scheduled'}</p>
        </article>;
      })}</div>
    </section>)}</div>}
  </div>;
}

export function AssetHandoversPage({ view = 'assigned' }) {
  const currentUser=user();
  const team=teamKey(currentUser.team_group);
  const [assets, setAssets] = useState([]);
  const [assetHandovers, setAssetHandovers] = useState([]);
  const [error, setError] = useState('');
  const load = async () => {
    try {
      const [teamAssets, assetRows] = await Promise.all([
        api('/api/team-assets'),
        api('/api/asset-handovers')
      ]);
      setAssets(teamAssets);setAssetHandovers(assetRows);
    }
    catch (e) { setError(e.message); }
  };
  useEffect(() => { load(); }, []);
  const acceptAsset = async id => {
    setError('');
    try { await api(`/api/team-assets/${id}/accept`, { method: 'POST' }); await load(); }
    catch (e) { setError(e.message); }
  };
  const assignedAssets=assets.filter(asset=>asset.assignment_status!=='pending_signature');
  const pendingAssets=assetHandovers.filter(row=>row.status==='pending_signature'&&teamKey(row.assigned_team)===team);
  const signedAssets=assetHandovers.filter(row=>row.status==='accepted_signed'
    &&(teamKey(row.assigned_team)===team||teamKey(row.from_team)===team));

  return <div className="space-y-6">
    {error && <p className="font-semibold text-red-600">{error}</p>}
    {view==='assigned'&&<>
      <h1 className="text-2xl font-black">Asset Handovers &amp; Sign-off</h1>
      <p className="text-sm text-slate-600">Assigned to {assetTeamLabel(currentUser.team_group)} · Accepted assets remain in use with your team.</p>
      {assignedAssets.length===0?<p className="card p-4">No assets are currently held by your team.</p>:<div className="card overflow-auto"><table className="table min-w-[900px]"><thead><tr><th>ESIC / Serial</th><th>Asset</th><th>Campus</th><th>Quantity</th><th>Condition</th><th>Assigned</th><th>Status</th></tr></thead><tbody>{assignedAssets.map(asset=><tr key={asset.id}><td>{asset.serial_code}</td><td>{asset.asset_name}</td><td>{asset.campus}</td><td>{asset.quantity}</td><td>{asset.condition_status}</td><td>{asset.assigned_at?when(asset.assigned_at):'—'}</td><td><span className="rounded-full bg-green-100 px-3 py-1 text-sm font-bold text-green-800">In Use</span></td></tr>)}</tbody></table></div>}
    </>}
    {view==='incoming'&&<>
      <h1 className="text-2xl font-black">Incoming Assets</h1>
      <h2 className="font-bold">Awaiting Asset Acceptance / Signature</h2>
      {pendingAssets.length===0?<p className="card p-4">No assets are awaiting sign-off.</p>:pendingAssets.map(asset=><div className="card mb-3 flex flex-wrap items-center justify-between gap-3 p-4" key={asset.id}>
        <div><b>{asset.asset_name}</b> · {asset.serial_code}<div className="text-sm text-slate-600">{asset.campus} · Qty {asset.asset_quantity||asset.quantity} · {asset.condition_status}</div><div className="text-sm">Forwarded from: {assetTeamLabel(asset.from_team)}</div></div>
        <button className="btn btn-primary" onClick={()=>acceptAsset(asset.id)}>Accept / Sign Asset</button>
      </div>)}
    </>}
    {view==='history'&&<>
      <h1 className="text-2xl font-black">Asset History</h1>
      <h2 className="font-bold">Signed Asset History</h2>
      <AssetHistoryTable rows={signedAssets}/>
    </>}
  </div>;
}

export function FoodHandoversPage({ view = 'incoming' }) {
  const currentUser = user();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [historyMeal, setHistoryMeal] = useState('all');
  const [historyStatus, setHistoryStatus] = useState('all');
  const load = async () => {
    try { setRows(await api('/api/signed-handovers')); }
    catch (e) { setError(e.message); }
  };
  useEffect(() => { load(); }, []);
  const accept = async id => {
    setError('');
    try { await api(`/api/signed-handovers/${id}/accept`, { method: 'POST' }); await load(); }
    catch (e) { setError(e.message); }
  };
  const incoming = rows.filter(row => row.to_group === currentUser.team_group && ['pending_acceptance', 'pending_signature', 'pending_sign'].includes(row.status));
  const ready = rows.filter(row => row.to_group === currentUser.team_group && row.status === 'accepted_signed' && currentUser.team_group !== 'server');
  const serverDistribution = rows.filter(row => row.to_group==='server' && row.status==='accepted_signed');
  const history = rows.filter(row => row.to_group === currentUser.team_group || row.from_group === currentUser.team_group);
  const historyStatuses=[...new Set(history.map(row=>row.status))].sort();
  const query=historySearch.trim().toLowerCase();
  const filteredHistory=history.filter(row=>{
    const meal=row.menu_meal_type||'';
    const matchesMeal=historyMeal==='all'||meal===historyMeal;
    const matchesStatus=historyStatus==='all'||row.status===historyStatus;
    const matchesQuery=!query||[row.item_name,row.menu_reference].some(value=>String(value||'').toLowerCase().includes(query));
    return matchesMeal&&matchesStatus&&matchesQuery;
  });

  return <div className="space-y-6">
    {error && <p className="font-semibold text-red-600">{error}</p>}
    {view==='incoming'&&<section>
      <h1 className="mb-4 text-2xl font-black">Incoming Food</h1>
      <h2 className="mb-2 font-bold">Food / Ingredients Awaiting Your Signature</h2>
      {incoming.length === 0 ? <p className="card p-4">No materials are awaiting acceptance.</p> : incoming.map(row =>
        <div className="card mb-3 flex flex-wrap items-center justify-between gap-3 p-4" key={row.id}>
          <div><b>{row.item_name}</b> · {row.quantity} {row.unit}<div className="text-sm text-slate-600">{stages[row.stage]} · {row.menu_reference}</div><div className="text-sm">Sent by {row.sent_by_name} at {when(row.sent_signed_at)}</div></div>
          <button className="btn btn-primary" onClick={() => accept(row.id)}>Accept / Sign Food</button>
        </div>)}
    </section>}
    {view==='forward'&&<section>
      <h1 className="mb-4 text-2xl font-black">Forward Food</h1>
      {currentUser.team_group === 'server'
        ?<><p className="card mb-4 p-4">After accepting food, record its distribution here. Use <Link className="font-bold text-[#0b7ec8]" to="/leader/gate-verification">One-Card Gate Verification</Link> for serving verification and Food Waste to report leftovers.</p>
          <h2 className="mb-2 text-xl font-bold">Accepted Food Ready for Distribution</h2>
          {serverDistribution.length===0?<p className="card p-4">No accepted food handovers are ready for distribution.</p>:serverDistribution.map(row=><DistributionForm key={row.id} row={row} onDone={load} onError={setError}/>)}</>
        :<>
      <h2 className="mb-2 font-bold">{currentUser.team_group === 'azegaj' ? 'Prepare & Forward Food' : 'Finish Cooking / Baking & Forward Food'}</h2>
      {ready.length === 0 ? <p className="card p-4">Accept an incoming handover before forwarding.</p> : ready.map(row =>
        <ForwardForm key={row.id} row={row} group={currentUser.team_group} onDone={load} onError={setError}/>)}
        </>}
    </section>}
    {view==='history'&&<section>
      <h1 className="mb-4 text-2xl font-black">Signed Food History</h1>
      <div className="card mb-4 grid gap-3 p-4 md:grid-cols-3">
        <input className="field" placeholder="Search item or meal reference" aria-label="Search food history by item" value={historySearch} onChange={event=>setHistorySearch(event.target.value)}/>
        <select className="field" aria-label="Filter food history by meal" value={historyMeal} onChange={event=>setHistoryMeal(event.target.value)}>
          <option value="all">All Meals</option><option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option>
        </select>
        <select className="field" aria-label="Filter food history by status" value={historyStatus} onChange={event=>setHistoryStatus(event.target.value)}>
          <option value="all">All Statuses</option>{historyStatuses.map(status=><option key={status} value={status}>{status.replaceAll('_',' ')}</option>)}
        </select>
      </div>
      <SignedTable rows={filteredHistory} emptyMessage="No signed food history matches these filters."/>
    </section>}
  </div>;
}

function DistributionForm({ row, onDone, onError }) {
  const [distributed,setDistributed]=useState(row.distributed_quantity||'');
  const submit=async event=>{
    event.preventDefault();onError('');
    try{await api(`/api/signed-handovers/${row.id}/distribute`,{method:'POST',body:JSON.stringify({distributed_quantity:distributed})});await onDone();}
    catch(e){onError(e.message);}
  };
  const variance=Number(distributed||0)-Number(row.output_quantity||0);
  return <form className="card mb-3 grid gap-3 p-4 md:grid-cols-4" onSubmit={submit}>
    <div className="md:col-span-4"><b>{row.item_name}</b> · {row.output_quantity||0} {row.output_unit?.replaceAll('_',' ')} expected for {row.student_count||0} students ({row.per_student||0} per student)</div>
    <input className="field" type="number" min="0" step="0.01" required placeholder="Distributed quantity" value={distributed} onChange={e=>setDistributed(e.target.value)}/>
    <div className="rounded-lg bg-slate-50 p-3 text-sm"><b>Variance</b><p>{variance>0?'+':''}{Math.round(variance*100)/100}</p></div>
    <div className="rounded-lg bg-slate-50 p-3 text-sm"><b>Status</b><p>{variance<0?'Shortfall':variance>0?'Surplus':'On track'}</p></div>
    <button className="btn btn-primary">Save Distribution</button>
  </form>;
}

function ForwardForm({ row, group, onDone, onError }) {
  const [form, setForm] = useState({ item_name: group === 'azegaj' ? `Prepared ${row.item_name}` : '', quantity: row.quantity, unit: row.unit, target_group: 'cooker', output_quantity: row.output_quantity||'', student_count: row.student_count||'', notes: '' });
  const submit = async event => {
    event.preventDefault();
    onError('');
    try {
      await api(`/api/signed-handovers/${row.id}/forward`, { method: 'POST', body: JSON.stringify(form) });
      await onDone();
    } catch (e) { onError(e.message); }
  };
  return <form className="card mb-3 grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-5" onSubmit={submit}>
    <div className="text-sm md:col-span-2 xl:col-span-5"><b>Accepted:</b> {row.item_name} · {row.quantity} {row.unit} · {row.menu_reference}</div>
    <div className="rounded-lg bg-sky-50 p-3 text-sm md:col-span-2 xl:col-span-5"><b>Calculated expected output:</b> {row.output_quantity||'—'} {row.output_unit?.replaceAll('_',' ')||'units'} for {row.student_count||0} students ({row.per_student||'—'} per student)</div>
    <input className="field" required placeholder={group === 'azegaj' ? 'Prepared item (e.g. Teff flour)' : 'Prepared meal / baked item'} value={form.item_name} onChange={e => setForm({ ...form, item_name: e.target.value })}/>
    <input className="field" type="number" min="0.01" step="0.01" required value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })}/>
    <select className="field" value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })}><option>kg</option><option>liter</option><option>quintal</option><option>piece</option></select>
    <input className="field" type="number" min="0.01" step="0.01" required placeholder="Actual output quantity" value={form.output_quantity} onChange={e => setForm({ ...form, output_quantity: e.target.value })}/>
    <input className="field" type="number" min="0" placeholder="Student count" value={form.student_count} onChange={e => setForm({ ...form, student_count: e.target.value })}/>
    {group === 'azegaj' && <select className="field" value={form.target_group} onChange={e => setForm({ ...form, target_group: e.target.value })}><option value="cooker">Cooker Team Leader</option><option value="bread_maker">Bread Maker Team Leader</option></select>}
    <input className="field" placeholder="Notes (optional)" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}/>
    <button className="btn btn-primary md:col-span-2 xl:col-span-5">{group === 'azegaj' ? 'Prepare & Sign Handover' : 'Handover Food & Sign'}</button>
  </form>;
}

export function AssetHandoverHistoryPage({ title = 'Asset Handover History' }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/api/asset-handovers')
      .then(data => setRows(data.filter(row => row.status === 'accepted_signed')))
      .catch(e => setError(e.message));
  }, []);
  return <div>
    <h1 className="mb-4 text-2xl font-black">{title}</h1>
    {error && <p className="mb-3 text-red-600">{error}</p>}
    <AssetHistoryTable rows={rows}/>
  </div>;
}

export function FoodHandoverHistoryPage({ title = 'Food Handover History' }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/api/signed-handovers')
      .then(data => setRows(data.filter(row => ['accepted_signed','completed_forwarded'].includes(row.status))))
      .catch(e => setError(e.message));
  }, []);
  return <div>
    <h1 className="mb-4 text-2xl font-black">{title}</h1>
    {error && <p className="mb-3 text-red-600">{error}</p>}
    <SignedTable rows={rows}/>
  </div>;
}

function SignedTable({ rows, emptyMessage = 'No signed handovers recorded yet.' }) {
  if (!rows.length) return <p className="card p-4">{emptyMessage}</p>;
  return <div className="card overflow-auto"><table className="table min-w-[1050px]">
    <thead><tr><th>Type</th><th>Chain</th><th>Item / Menu</th><th>Input</th><th>Expected Output</th><th>Students / Per Student</th><th>Distributed / Variance</th><th>Stage</th><th>Sender signature</th><th>Receiver signature</th><th>Status</th></tr></thead>
    <tbody>{rows.map(row => <tr key={row.id}>
      <td><span className="rounded-full bg-sky-100 px-2 py-1 text-xs font-bold text-sky-800">Food</span></td>
      <td>#{row.chain_root_id || row.id}</td>
      <td>{row.item_name}<div className="text-xs text-slate-500">{row.menu_reference}</div></td>
      <td>{row.quantity} {row.unit}</td>
      <td>{row.output_quantity??'—'} {row.output_unit?.replaceAll('_',' ')||''}</td>
      <td>{row.student_count||0} / {row.per_student||'—'}</td>
      <td>{row.distributed_quantity??'—'} / {row.variance_quantity??'—'} <span className="text-xs text-slate-500">({row.distribution_status?.replaceAll('_',' ')||'not started'})</span></td>
      <td>{stages[row.stage] || row.stage}</td>
      <td>{row.sent_by_name}<div className="text-xs text-slate-500">{when(row.sent_signed_at)}</div></td>
      <td>{row.accepted_by_name || 'Pending'}<div className="text-xs text-slate-500">{when(row.accepted_signed_at)}</div></td>
      <td>{row.status.replaceAll('_', ' ')}</td>
    </tr>)}</tbody>
  </table></div>;
}

function AssetHistoryTable({ rows }) {
  if (!rows.length) return <p className="card p-4">No signed asset handovers recorded yet.</p>;
  return <div className="card overflow-auto"><table className="table min-w-[900px]">
    <thead><tr><th>Type</th><th>ESIC / Serial</th><th>Asset</th><th>Campus</th><th>Quantity</th><th>Condition</th><th>From Team</th><th>Assigned Team</th><th>Signed By</th><th>Status</th></tr></thead>
    <tbody>{rows.map(row=><tr key={row.id}>
      <td><span className="rounded-full bg-indigo-100 px-2 py-1 text-xs font-bold text-indigo-800">Asset</span></td>
      <td>{row.serial_code}</td><td>{row.asset_name}</td><td>{row.campus}</td><td>{row.asset_quantity||row.quantity}</td><td>{row.condition_status}</td><td>{assetTeamLabel(row.from_team)}</td><td>{assetTeamLabel(row.assigned_team)}</td>
      <td>{row.signed_by_name||'Pending'}<div className="text-xs text-slate-500">{when(row.signed_at)}</div></td><td>{row.status.replaceAll('_',' ')}</td>
    </tr>)}</tbody>
  </table></div>;
}

export function LeaderWasteLog() {
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState('');
  const [form, setForm] = useState({ log_date: new Date().toISOString().slice(0, 10), meal_type: 'lunch', prepared_portions: '', served_portions: '', wasted_kg: '', notes: '' });
  const load = async () => {
    try { setRows(await api('/api/waste')); } catch (e) { setMessage(e.message); }
  };
  useEffect(() => { load(); }, []);
  const submit = async event => {
    event.preventDefault();
    setMessage('');
    try {
      await api('/api/waste', { method: 'POST', body: JSON.stringify(form) });
      setMessage('Meal distribution and waste recorded.');
      await load();
    } catch (e) { setMessage(e.message); }
  };
  return <div><h1 className="mb-4 text-2xl font-black">Daily Served Portions &amp; Food Waste</h1>
    <form className="card mb-5 grid gap-3 p-5 md:grid-cols-5" onSubmit={submit}>
      <input className="field" type="date" required value={form.log_date} onChange={e => setForm({ ...form, log_date: e.target.value })}/>
      <select className="field" value={form.meal_type} onChange={e => setForm({ ...form, meal_type: e.target.value })}><option>breakfast</option><option>lunch</option><option>dinner</option></select>
      <input className="field" type="number" min="0" required placeholder="Prepared" value={form.prepared_portions} onChange={e => setForm({ ...form, prepared_portions: e.target.value })}/>
      <input className="field" type="number" min="0" required placeholder="Served" value={form.served_portions} onChange={e => setForm({ ...form, served_portions: e.target.value })}/>
      <input className="field" type="number" min="0" step="0.01" required placeholder="Wasted kg" value={form.wasted_kg} onChange={e => setForm({ ...form, wasted_kg: e.target.value })}/>
      <button className="btn btn-primary">Record Served / Waste</button>
      <input className="field md:col-span-5" placeholder="Notes" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}/>
    </form>
    {message && <p className="mb-3 text-sm font-semibold">{message}</p>}
    <div className="card overflow-auto"><table className="table"><thead><tr><th>Date</th><th>Meal</th><th>Prepared</th><th>Served</th><th>Wasted kg</th></tr></thead><tbody>
      {rows.map(row => <tr key={row.id}><td>{row.log_date?.slice(0, 10)}</td><td>{row.meal_type}</td><td>{row.prepared_portions}</td><td>{row.served_portions}</td><td>{row.wasted_kg}</td></tr>)}
    </tbody></table></div>
  </div>;
}
