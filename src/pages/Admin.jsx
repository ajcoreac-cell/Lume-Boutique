import { useEffect, useState } from 'react';
import { supabase, calcularPrecioSugerido } from '../supabaseClient';
import {
  Menu, X, Package, FolderTree, ClipboardList, LogOut,
  Plus, Trash2, Upload, Eye, EyeOff, ShoppingBag
} from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Admin() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [seccion, setSeccion] = useState('productos');

  const [categorias, setCategorias] = useState([]);
  const [productos, setProductos] = useState([]);
  const [pedidos, setPedidos] = useState([]);

  // Form categoría
  const [nuevaCat, setNuevaCat] = useState('');

  // Form producto
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [costoCompra, setCostoCompra] = useState('');
  const [precioVenta, setPrecioVenta] = useState('');
  const [tallas, setTallas] = useState('');
  const [colores, setColores] = useState('');
  const [stock, setStock] = useState(1);
  const [archivos, setArchivos] = useState([]);
  const [guardando, setGuardando] = useState(false);

  const precioSugerido = calcularPrecioSugerido(costoCompra);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) cargarTodo();
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
      if (sess) cargarTodo();
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function cargarTodo() {
    const [{ data: cats }, { data: prods }, { data: peds }] = await Promise.all([
      supabase.from('categorias').select('*').order('nombre', { ascending: true }),
      supabase.from('productos').select('*, categorias(nombre), producto_media(*)').order('creado_en', { ascending: false }),
      supabase.from('pedidos').select('*').order('creado_en', { ascending: false }),
    ]);
    if (cats) setCategorias(cats);
    if (prods) setProductos(prods);
    if (peds) setPedidos(peds);
  }

  async function login(e) {
    e.preventDefault();
    setAuthError('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setAuthError('Correo o contraseña incorrectos.');
  }

  async function crearCategoria(e) {
    e.preventDefault();
    if (!nuevaCat.trim()) return;
    const slug = nuevaCat.trim().toLowerCase().replace(/\s+/g, '-');
    await supabase.from('categorias').insert([{ nombre: nuevaCat.trim(), slug }]);
    setNuevaCat('');
    cargarTodo();
  }

  async function eliminarCategoria(id) {
    if (!confirm('¿Eliminar esta categoría?')) return;
    await supabase.from('categorias').delete().eq('id', id);
    cargarTodo();
  }

  async function guardarProducto(e) {
    e.preventDefault();
    if (!nombre.trim()) return;
    setGuardando(true);

    const { data: prod, error } = await supabase
      .from('productos')
      .insert([{
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || null,
        categoria_id: categoriaId || null,
        costo_compra: Number(costoCompra) || 0,
        precio_venta: Number(precioVenta) || precioSugerido,
        tallas: tallas.split(',').map((s) => s.trim()).filter(Boolean),
        colores: colores.split(',').map((s) => s.trim()).filter(Boolean),
        stock: Number(stock) || 0,
        activo: true,
      }])
      .select()
      .single();

    if (!error && prod && archivos.length > 0) {
      for (let i = 0; i < archivos.length; i++) {
        const file = archivos[i];
        const esVideo = file.type.startsWith('video/');
        const ext = file.name.split('.').pop();
        const filePath = `${prod.id}/${Date.now()}_${i}.${ext}`;

        const { error: upErr } = await supabase.storage
          .from('catalogo')
          .upload(filePath, file);

        if (!upErr) {
          const { data: pub } = supabase.storage.from('catalogo').getPublicUrl(filePath);
          await supabase.from('producto_media').insert([{
            producto_id: prod.id,
            url: pub.publicUrl,
            tipo: esVideo ? 'video' : 'imagen',
            orden: i,
          }]);
        }
      }
    }

    setNombre('');
    setDescripcion('');
    setCategoriaId('');
    setCostoCompra('');
    setPrecioVenta('');
    setTallas('');
    setColores('');
    setStock(1);
    setArchivos([]);
    setGuardando(false);
    cargarTodo();
  }

  async function toggleActivo(prod) {
    await supabase.from('productos').update({ activo: !prod.activo }).eq('id', prod.id);
    cargarTodo();
  }

  async function eliminarProducto(id) {
    if (!confirm('¿Eliminar esta prenda?')) return;
    await supabase.from('productos').delete().eq('id', id);
    cargarTodo();
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4">
        <form onSubmit={login} className="bg-white p-6 rounded-2xl shadow-sm border border-stone-200 w-full max-w-sm">
          <div className="flex items-center gap-2 mb-5">
            <ShoppingBag className="w-6 h-6 text-rose-600" />
            <h1 className="text-xl font-bold">Lumé Boutique · Admin</h1>
          </div>
          {authError && <p className="text-sm text-red-600 mb-3">{authError}</p>}
          <input
            type="email"
            placeholder="Correo"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full mb-3 px-3 py-2 border rounded-lg text-sm"
            required
          />
          <input
            type="password"
            placeholder="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full mb-4 px-3 py-2 border rounded-lg text-sm"
            required
          />
          <button className="w-full py-2.5 bg-stone-900 text-white rounded-lg font-medium hover:bg-stone-800">
            Ingresar
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Barra superior */}
      <header className="bg-white border-b border-stone-200 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <button onClick={() => setDrawerOpen(true)} className="p-2 rounded-lg hover:bg-stone-100">
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="font-bold text-lg">Lumé Boutique · Gestión</h1>
        </div>
        <Link to="/" className="text-sm text-rose-600 font-medium hover:underline">
          Ver catálogo →
        </Link>
      </header>

      {/* Menú lateral desplegable */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <aside className="relative bg-white w-64 max-w-[80%] h-full shadow-xl p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6">
                <span className="font-bold text-lg">Menú</span>
                <button onClick={() => setDrawerOpen(false)} className="p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
                <button
                  onClick={() => { setSeccion('productos'); setDrawerOpen(false); }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    seccion === 'productos' ? 'bg-stone-900 text-white' : 'hover:bg-stone-100'
                  }`}
                >
                  <Package className="w-4 h-4" /> Productos
                </button>
                <button
                  onClick={() => { setSeccion('categorias'); setDrawerOpen(false); }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    seccion === 'categorias' ? 'bg-stone-900 text-white' : 'hover:bg-stone-100'
                  }`}
                >
                  <FolderTree className="w-4 h-4" /> Categorías
                </button>
                <button
                  onClick={() => { setSeccion('pedidos'); setDrawerOpen(false); }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    seccion === 'pedidos' ? 'bg-stone-900 text-white' : 'hover:bg-stone-100'
                  }`}
                >
                  <ClipboardList className="w-4 h-4" /> Pedidos
                </button>
              </nav>
            </div>
            <button
              onClick={() => supabase.auth.signOut()}
              className="flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg"
            >
              <LogOut className="w-4 h-4" /> Cerrar sesión
            </button>
          </aside>
        </div>
      )}

      {/* Contenido */}
      <main className="max-w-5xl mx-auto p-4">
        {seccion === 'productos' && (
          <div className="space-y-6">
            <form onSubmit={guardarProducto} className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm space-y-4">
              <h2 className="font-bold text-lg flex items-center gap-2">
                <Plus className="w-5 h-5 text-rose-600" /> Nueva prenda
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Nombre de la prenda"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="px-3 py-2 border rounded-lg text-sm"
                  required
                />
                <select
                  value={categoriaId}
                  onChange={(e) => setCategoriaId(e.target.value)}
                  className="px-3 py-2 border rounded-lg text-sm bg-white"
                >
                  <option value="">Sin categoría</option>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>{c.nombre}</option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.01"
                  placeholder="Costo de compra (C$)"
                  value={costoCompra}
                  onChange={(e) => {
                    setCostoCompra(e.target.value);
                    const sug = calcularPrecioSugerido(e.target.value);
                    setPrecioVenta(sug ? String(sug) : '');
                  }}
                  className="px-3 py-2 border rounded-lg text-sm"
                  required
                />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Precio de venta (C$)"
                    value={precioVenta}
                    onChange={(e) => setPrecioVenta(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    required
                  />
                  <span className="text-xs text-stone-500 whitespace-nowrap">
                    Sugerido: <b>C$ {precioSugerido}</b>
                  </span>
                </div>
                <input
                  type="text"
                  placeholder="Tallas (ej. S, M, L)"
                  value={tallas}
                  onChange={(e) => setTallas(e.target.value)}
                  className="px-3 py-2 border rounded-lg text-sm"
                />
                <input
                  type="text"
                  placeholder="Colores (ej. Negro, Beige)"
                  value={colores}
                  onChange={(e) => setColores(e.target.value)}
                  className="px-3 py-2 border rounded-lg text-sm"
                />
                <input
                  type="number"
                  placeholder="Stock"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="px-3 py-2 border rounded-lg text-sm"
                />
                <label className="flex items-center gap-2 px-3 py-2 border border-dashed rounded-lg text-sm cursor-pointer hover:bg-stone-50">
                  <Upload className="w-4 h-4 text-stone-500" />
                  <span className="truncate">
                    {archivos.length > 0 ? `${archivos.length} archivo(s) listos` : 'Subir fotos o videos'}
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    onChange={(e) => setArchivos(Array.from(e.target.files))}
                    className="hidden"
                  />
                </label>
              </div>
              <textarea
                placeholder="Descripción (opcional)"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                rows="2"
                className="w-full px-3 py-2 border rounded-lg text-sm"
              />
              <button
                disabled={guardando}
                className="px-5 py-2.5 bg-stone-900 text-white rounded-xl text-sm font-medium hover:bg-stone-800 disabled:opacity-50"
              >
                {guardando ? 'Guardando...' : 'Guardar prenda'}
              </button>
            </form>

            {/* Lista de prendas */}
            <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
              <div className="divide-y divide-stone-100">
                {productos.map((p) => (
                  <div key={p.id} className="p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-14 bg-stone-100 rounded-lg overflow-hidden shrink-0">
                        {p.producto_media?.[0] && (
                          p.producto_media[0].tipo === 'video' ? (
                            <video src={p.producto_media[0].url} className="w-full h-full object-cover" />
                          ) : (
                            <img src={p.producto_media[0].url} alt="" className="w-full h-full object-cover" />
                          )
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">{p.nombre}</p>
                        <p className="text-xs text-stone-500">
                          Costo: C$ {p.costo_compra} · Venta: <b className="text-rose-600">C$ {p.precio_venta}</b> · Stock: {p.stock}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => toggleActivo(p)} className="p-2 rounded-lg hover:bg-stone-100" title="Mostrar/Ocultar">
                        {p.activo ? <Eye className="w-4 h-4 text-emerald-600" /> : <EyeOff className="w-4 h-4 text-stone-400" />}
                      </button>
                      <button onClick={() => eliminarProducto(p.id)} className="p-2 rounded-lg hover:bg-red-50 text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {seccion === 'categorias' && (
          <div className="bg-white p-5 rounded-2xl border border-stone-200 max-w-md space-y-4">
            <h2 className="font-bold text-lg">Categorías</h2>
            <form onSubmit={crearCategoria} className="flex gap-2">
              <input
                type="text"
                placeholder="Ej. Vestidos, Blusas..."
                value={nuevaCat}
                onChange={(e) => setNuevaCat(e.target.value)}
                className="flex-1 px-3 py-2 border rounded-lg text-sm"
              />
              <button className="px-4 py-2 bg-stone-900 text-white rounded-lg text-sm">Agregar</button>
            </form>
            <div className="divide-y">
              {categorias.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between text-sm">
                  <span>{c.nombre}</span>
                  <button onClick={() => eliminarCategoria(c.id)} className="text-red-500 p-1">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {seccion === 'pedidos' && (
          <div className="bg-white p-5 rounded-2xl border border-stone-200">
            <h2 className="font-bold text-lg mb-3">Pedidos registrados</h2>
            {pedidos.length === 0 ? (
              <p className="text-sm text-stone-500">Aún no hay pedidos registrados.</p>
            ) : (
              <div className="divide-y">
                {pedidos.map((ped) => (
                  <div key={ped.id} className="py-3 text-sm">
                    <p className="font-semibold">{ped.cliente_nombre} — C$ {ped.total}</p>
                    <p className="text-stone-600">{ped.detalle}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
