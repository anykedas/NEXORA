const $ = id => document.getElementById(id);
const money = value => Number(value || 0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const date = value => new Date(value).toLocaleDateString('pt-BR');
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let db = { products:[], customers:[], sales:[], finance:[] };
let currentUser = null;

async function api(url, options={}) {
  const response = await fetch('/api'+url,{credentials:'same-origin',headers:{'Content-Type':'application/json',...(options.headers||{})},...options});
  if (response.status === 204) return null;
  const type = response.headers.get('content-type') || '';
  if (!response.ok) {
    const payload = type.includes('application/json') ? await response.json() : {};
    if (response.status === 401 && !url.startsWith('/auth/')) showAuth();
    throw new Error(payload.error || 'Não foi possível concluir a operação.');
  }
  return type.includes('application/json') ? response.json() : response.text();
}
function showAuth(message='') {
  $('authOverlay').hidden = false;
  $('appShell').style.display = 'none';
  $('authMessage').textContent = message;
}
function hideAuth() {
  $('authOverlay').hidden = true;
  $('appShell').style.display = '';
}
async function checkAuth() {
  try {
    const status = await api('/auth/status');
    if (status.demoMode) { currentUser = { name: 'Visitante', email: 'demo@nexora.local' }; hideAuth(); await loadData(); return; }
    if (!status.configured) {
      $('authTitle').textContent = 'Configurar acesso';
      $('authDescription').textContent = 'Crie a conta administradora para iniciar o ERP Master.';
      $('authNameWrap').hidden = false;
      $('authForm').elements.namedItem('name').required = true;
      $('authSubmit').textContent = 'Criar conta e acessar';
      $('authForm').dataset.mode = 'setup';
      showAuth();
      return;
    }
    const session = await api('/auth/me');
    currentUser = session.user;
    hideAuth();
    await loadData();
  } catch {
    $('authTitle').textContent = 'Acessar ERP Master';
    $('authDescription').textContent = 'Entre com seu e-mail e senha.';
    $('authNameWrap').hidden = true;
    $('authForm').elements.namedItem('name').required = false;
    $('authSubmit').textContent = 'Entrar';
    $('authForm').dataset.mode = 'login';
    showAuth();
  }
}
$('authForm').addEventListener('submit',async event=>{
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const mode = event.currentTarget.dataset.mode;
  const payload = mode === 'setup'
    ? {name:form.get('name'),email:form.get('email'),password:form.get('password')}
    : {email:form.get('email'),password:form.get('password')};
  $('authSubmit').disabled = true;
  $('authMessage').textContent = 'Aguarde...';
  try {
    const result = await api('/auth/'+(mode==='setup'?'setup':'login'),{method:'POST',body:JSON.stringify(payload)});
    currentUser = result.user;
    hideAuth();
    $('authForm').reset();
    await loadData();
  } catch(error) { $('authMessage').textContent = error.message; }
  finally { $('authSubmit').disabled = false; }
});
$('logoutBtn').addEventListener('click',async()=>{
  try { await api('/auth/logout',{method:'POST'}); } finally { currentUser=null; showAuth('Sessão encerrada.'); }
});
async function loadData() {
  try {
    const results = await Promise.all([
      api('/products'),api('/customers'),api('/sales'),api('/finance'),api('/dashboard')
    ]);
    [db.products,db.customers,db.sales,db.finance] = results;
    render();
    renderDashboard(results[4]);
  } catch(error) { alert(error.message); }
}
function render() {
  renderProducts(); renderCustomers(); renderSales(); renderFinance();
  $('recentSales').innerHTML = db.sales.slice(0,5).map(s=>'<tr><td><b>VD-'+String(s.code).padStart(4,'0')+'</b></td><td>'+escapeHtml(s.client)+'</td><td>'+date(s.created_at)+'</td><td>'+money(s.value)+'</td><td><span class="status">'+escapeHtml(s.status)+'</span></td></tr>').join('') || '<tr><td colspan="5" class="empty">Nenhuma venda cadastrada.</td></tr>';
}
function renderDashboard(data) {
  $('revenue').textContent = money(data.sales.revenue);
  $('salesCount').textContent = data.sales.count;
  $('customerCount').textContent = data.customers.count;
  $('stockCount').textContent = data.products.stock;
  $('lowStockText').textContent = data.products.low_stock+' itens precisam de reposição';
  $('incomeValue').textContent = money(data.finance.income);
  $('expenseValue').textContent = money(data.finance.expenses);
  $('balanceValue').textContent = money(data.finance.income-data.finance.expenses);
  $('receivableValue').textContent = money(db.sales.filter(s=>s.status==='Pendente').reduce((sum,s)=>sum+Number(s.value),0));
  $('reportProducts').textContent = db.products.length;
  $('ticketValue').textContent = money(data.sales.count ? data.sales.revenue/data.sales.count : 0);
  $('newCustomersValue').textContent = data.customers.count;
}
function renderProducts() {
  const q=($('productSearch')?.value||'').toLowerCase();
  $('productsRows').innerHTML=db.products.filter(p=>p.name.toLowerCase().includes(q)).map(p=>'<tr><td><b>'+escapeHtml(p.name)+'</b></td><td>'+escapeHtml(p.category)+'</td><td>'+money(p.price)+'</td><td>'+p.stock+'</td><td><span class="status '+(p.stock<6?'warn':'')+'">'+(p.stock<6?'Estoque baixo':'Disponível')+'</span></td><td><button class="table-action" data-action="edit-product" data-id="'+escapeHtml(p.id)+'">Editar</button> <button class="table-action danger" data-action="delete-product" data-id="'+escapeHtml(p.id)+'">Excluir</button></td></tr>').join('') || '<tr><td colspan="6" class="empty">Nenhum produto cadastrado.</td></tr>';
}
function renderCustomers() {
  const q=($('customerSearch')?.value||'').toLowerCase();
  $('customersRows').innerHTML=db.customers.filter(c=>c.name.toLowerCase().includes(q)).map(c=>'<tr><td><b>'+escapeHtml(c.name)+'</b></td><td>'+escapeHtml(c.email)+'</td><td>'+escapeHtml(c.phone)+'</td><td>'+date(c.created_at)+'</td><td><button class="table-action" data-action="edit-customer" data-id="'+escapeHtml(c.id)+'">Editar</button> <button class="table-action danger" data-action="delete-customer" data-id="'+escapeHtml(c.id)+'">Excluir</button></td></tr>').join('') || '<tr><td colspan="5" class="empty">Nenhum cliente cadastrado.</td></tr>';
}
function renderSales() {
  $('salesRows').innerHTML=db.sales.map(s=>'<tr><td><b>VD-'+String(s.code).padStart(4,'0')+'</b></td><td>'+escapeHtml(s.client)+'</td><td>'+escapeHtml(s.items_summary||'—')+'</td><td>'+date(s.created_at)+'</td><td>'+money(s.value)+'</td><td><span class="status '+(s.status==='Pendente'?'warn':'')+'">'+escapeHtml(s.status)+'</span></td><td><button class="table-action" data-action="toggle-sale" data-id="'+escapeHtml(s.id)+'" data-status="'+escapeHtml(s.status)+'">Alterar status</button></td></tr>').join('') || '<tr><td colspan="7" class="empty">Nenhuma venda cadastrada.</td></tr>';
}
function renderFinance() {
  $('financeRows').innerHTML = db.finance.map(f=>'<tr><td>'+escapeHtml(f.desc)+'</td><td>'+escapeHtml(f.cat)+'</td><td>'+date(f.created_at)+'</td><td>'+money(f.value)+'</td><td><span class="status '+(f.type==='Saída'?'warn':'')+'">'+escapeHtml(f.type)+'</span></td></tr>').join('') || '<tr><td colspan="5" class="empty">Nenhuma movimentação cadastrada.</td></tr>';
}
async function newProduct() {
  const name=prompt('Nome do produto:'); if(!name)return;
  const category=prompt('Categoria:','Geral')||'Geral';
  const price=Number(prompt('Preço (R$):','0')),stock=Number(prompt('Quantidade em estoque:','0'));
  if(!Number.isFinite(price)||!Number.isInteger(stock)||price<0||stock<0)return alert('Informe valores válidos.');
  try { await api('/products',{method:'POST',body:JSON.stringify({name,category,price,stock})}); await loadData(); } catch(e){alert(e.message);}
}
async function newCustomer() {
  const name=prompt('Nome do cliente:'); if(!name)return;
  const email=prompt('E-mail:')||'',phone=prompt('Telefone:')||'';
  try { await api('/customers',{method:'POST',body:JSON.stringify({name,email,phone})}); await loadData(); } catch(e){alert(e.message);}
}
async function newSale() {
  if(!db.customers.length)return alert('Cadastre um cliente primeiro.');
  if(!db.products.some(p=>p.stock>0))return alert('Cadastre produtos com estoque disponível primeiro.');
  const customerOptions=db.customers.map((c,i)=>(i+1)+'. '+c.name).join('\n');
  const customerChoice=Number(prompt('Selecione o cliente pelo número:\n'+customerOptions,'1'));
  if(!Number.isInteger(customerChoice)||customerChoice<1||customerChoice>db.customers.length)return;
  const available=db.products.filter(p=>p.stock>0);
  const productOptions=available.map((p,i)=>(i+1)+'. '+p.name+' — '+money(p.price)+' (estoque: '+p.stock+')').join('\n');
  const productChoice=Number(prompt('Selecione o produto pelo número:\n'+productOptions,'1'));
  if(!Number.isInteger(productChoice)||productChoice<1||productChoice>available.length)return;
  const product=available[productChoice-1];
  const quantity=Number(prompt('Quantidade (máximo '+product.stock+'):','1'));
  if(!Number.isInteger(quantity)||quantity<1||quantity>product.stock)return alert('Quantidade inválida ou estoque insuficiente.');
  const status=confirm('Marcar esta venda como concluída? (Cancelar = pendente)')?'Concluída':'Pendente';
  try {
    const result=await api('/sales',{method:'POST',body:JSON.stringify({customerId:db.customers[customerChoice-1].id,items:[{productId:product.id,quantity}],status})});
    await loadData();
    alert('Venda '+result.code+' registrada. Total: '+money(result.value)+'. Estoque atualizado.');
  } catch(error){alert(error.message);}
}
async function newExpense() {
  const description=prompt('Descrição da despesa:'); if(!description)return;
  const amount=Number(prompt('Valor (R$):','0')); if(!Number.isFinite(amount)||amount<=0)return alert('Valor inválido.');
  const category=prompt('Categoria:','Despesas')||'Despesas';
  try { await api('/finance/expenses',{method:'POST',body:JSON.stringify({description,category,amount})}); await loadData(); } catch(e){alert(e.message);}
}
async function editProduct(id) {
  const item=db.products.find(x=>x.id===id); if(!item)return;
  const name=prompt('Nome do produto:',item.name); if(name===null)return;
  const category=prompt('Categoria:',item.category); if(category===null)return;
  const price=Number(prompt('Preço (R$):',String(item.price)));
  const stock=Number(prompt('Quantidade em estoque:',String(item.stock)));
  if(!Number.isFinite(price)||!Number.isInteger(stock)||price<0||stock<0)return alert('Informe valores válidos.');
  try { await api('/products/'+id,{method:'PATCH',body:JSON.stringify({name,category,price,stock})}); await loadData(); } catch(e){alert(e.message);}
}
async function deleteProduct(id) {
  if(!confirm('Excluir este produto?'))return;
  try { await api('/products/'+id,{method:'DELETE'}); await loadData(); } catch(e){alert(e.message);}
}
async function editCustomer(id) {
  const item=db.customers.find(x=>x.id===id); if(!item)return;
  const name=prompt('Nome do cliente:',item.name); if(name===null)return;
  const email=prompt('E-mail:',item.email); if(email===null)return;
  const phone=prompt('Telefone:',item.phone); if(phone===null)return;
  try { await api('/customers/'+id,{method:'PATCH',body:JSON.stringify({name,email,phone})}); await loadData(); } catch(e){alert(e.message);}
}
async function deleteCustomer(id) {
  if(!confirm('Excluir este cliente? Clientes vinculados a vendas não podem ser excluídos.'))return;
  try { await api('/customers/'+id,{method:'DELETE'}); await loadData(); } catch(e){alert(e.message);}
}
async function toggleSaleStatus(id,status) {
  const next=status==='Concluída'?'Pendente':'Concluída';
  if(!confirm('Alterar o status desta venda para '+next+'?'))return;
  try { await api('/sales/'+id+'/status',{method:'PATCH',body:JSON.stringify({status:next})}); await loadData(); } catch(e){alert(e.message);}
}

function exportCSV() { window.location.href='/api/reports/sales.csv'; }
function go(page) {
  document.querySelectorAll('.page').forEach(x=>x.classList.remove('show'));
  $(page).classList.add('show');
  document.querySelectorAll('.nav button').forEach(x=>x.classList.toggle('active',x.dataset.page===page));
  $('crumb').textContent=document.querySelector('[data-page="'+page+'"]').innerText.trim();
}
document.querySelectorAll('.nav button').forEach(button=>button.addEventListener('click',()=>go(button.dataset.page)));
document.addEventListener('click',event=>{const button=event.target.closest('[data-action]');if(!button)return;switch(button.dataset.action){case 'go-sales':go('sales');break;case 'new-product':newProduct();break;case 'new-customer':newCustomer();break;case 'new-sale':newSale();break;case 'new-expense':newExpense();break;case 'export-sales':exportCSV();break;}});
['productsRows','customersRows','salesRows'].forEach(id=>$(id).addEventListener('click',event=>{const button=event.target.closest('[data-action]');if(!button)return;const id=button.dataset.id;switch(button.dataset.action){case 'edit-product':editProduct(id);break;case 'delete-product':deleteProduct(id);break;case 'edit-customer':editCustomer(id);break;case 'delete-customer':deleteCustomer(id);break;case 'toggle-sale':toggleSaleStatus(id,button.dataset.status);break;}}));
$('productSearch').addEventListener('input',renderProducts);
$('customerSearch').addEventListener('input',renderCustomers);
window.go=go; window.newProduct=newProduct; window.newCustomer=newCustomer; window.newSale=newSale; window.newExpense=newExpense; window.exportCSV=exportCSV;
checkAuth();