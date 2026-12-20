import { useEffect, useState } from 'react';
import { supabase, calcularPrecioSugerido } from '../supabaseClient';
import {
  Menu, X, Package, FolderTree, Users, ShoppingCart, BarChart3,
  LogOut, Plus, Trash2, Pencil, Upload, Eye, EyeOff, ShoppingBag, MessageCircle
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
  const [clientes, setClientes] = useState([]);
  const [ventas, setVentas] = useState([]);

  // Categoría
  const [nuevaCat, setNuevaCat] = useState('');

  // Producto (Crear / Editar)
  const [editandoId, setEditandoId] = useState(null);
  const [mediaActual, setMediaActual] = useState([]);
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

  // Cliente
  const [cliNombre, setCliNombre] = useState('');
  const [cliTelefono, setCliTelefono] = useState('');
  const [cliDireccion, setCliDireccion] = useState('');
  const [cliNotas, setCliNotas] = useState('');

  // Venta
  const [ventaClienteId, setVentaClienteId] = useState('');
  const [ventaProductoId, setVentaProductoId] = useState('');
  const [ventaCantidad, setVentaCantidad] = useState(1);
  const [ventaPrecio, setVentaPrecio] = useState('');
  const [ventaEstado, setVentaEstado] = useState('pagado');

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
    const [{ data: cats }, { data: prods }, { data: clis }, { data: vts }] = await Promise.all([
      supabase.from('categorias').select('*').order('nombre', { ascending: true }),
      supabase.from('productos').select('*, categorias(nombre), producto_media(*)').order('creado_en', { ascending: false }),
      supabase.from('clientes').select('*').order('nombre', { ascending: true }),
      supabase.from('ventas').select('*, clientes(nombre)').order('creado_en', { ascending: false }),
    ]);
    if (cats) setCategorias(cats);
    if (prods) {
      setProductos(prods.map((p) => ({
        ...p,
        producto_media: (p.producto_media || []).sort((a, b) => a.orden - b.orden),
      })));
    }
    if (clis) setClientes(clis);
    if (vts) setVentas(vts);
  }

  async function login(e) {
    e.preventDefault();
    setAuthError('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setAuthError(error.message);
  }

  // ---- CATEGORÍAS ----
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

  // ---- PRODUCTOS (CREAR / EDITAR) ----
  function limpiarFormProducto() {
    setEditandoId(null);
    setMediaActual([]);
    setNombre('');
    setDescripcion('');
    setCategoriaId('');
    setCostoCompra('');
    setPrecioVenta('');
    setTallas('');
    setColores('');
    setStock(1);
    setArchivos([]);
  }

  function iniciarEdicion(prod) {
    setEditandoId(prod.id);
    setMediaActual(prod.producto_media || []);
    setNombre(prod.nombre || '');
    setDescripcion(prod.descripcion || '');
    setCategoriaId(prod.categoria_id || '');
    setCostoCompra(String(prod.costo_compra ?? ''));
    setPrecioVenta(String(prod.precio_venta ?? ''));
    setTallas((prod.tallas || []).join(', '));
    setColores((prod.colores || []).join(', '));
    setStock(prod.stock ?? 0);
    setArchivos([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function eliminarMedia(mediaId) {
    if (!confirm('¿Eliminar esta foto o video?')) return;
    await supabase.from('producto_media').delete().eq('id', mediaId);
    setMediaActual((prev) => prev.filter((m) => m.id !== mediaId));
    cargarTodo();
  }

  async function guardarProducto(e) {
    e.preventDefault();
    if (!nombre.trim()) return;
    setGuardando(true);

    const payload = {
      nombre: nombre.trim(),
      descripcion: descripcion.trim() || null,
      categoria_id: categoriaId || null,
      costo_compra: Number(costoCompra) || 0,
      precio_venta: Number(precioVenta) || precioSugerido,
      tallas: tallas.split(',').map((s) => s.trim()).filter(Boolean),
      colores: colores.split(',').map((s) => s.trim()).filter(Boolean),
      stock: Number(stock) || 0,
    };

    let productoId = editandoId;

    if (editandoId) {
      await supabase.from('productos').update(payload).eq('id', editandoId);
    } else {
      const { data: prod } = await supabase
        .from('productos')
        .insert([{ ...payload, activo: true }])
        .select()
        .single();
      productoId = prod?.id;
    }

    if (productoId && archivos.length > 0) {
      const ordenBase = mediaActual.length;
      for (let i = 0; i < archivos.length; i++) {
        const file = archivos[i];
        const esVideo = file.type.startsWith('video/');
        const ext = file.name.split('.').pop();
        const filePath = `${productoId}/${Date.now()}_${i}.${ext}`;

        const { error: upErr } = await supabase.storage.from('catalogo').upload(filePath, file);
        if (!upErr) {
          const { data: pub } = supabase.storage.from('catalogo').getPublicUrl(filePath);
          await supabase.from('producto_media').insert([{
            producto_id: productoId,
            url: pub.publicUrl,
            tipo: esVideo ? 'video' : 'imagen',
            orden: ordenBase + i,
          }]);
        }
      }
    }

    limpiarFormProducto();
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
    if (editandoId === id) limpiarFormProducto();
    cargarTodo();
  }

  // ---- CLIENTES ----
  async function guardarCliente(e) {
    e.preventDefault();
    if (!cliNombre.trim()) return;
    await supabase.from('clientes').insert([{
      nombre: cliNombre.trim(),
      telefono: cliTelefono.trim() || null,
      direccion: cliDireccion.trim() || null,
      notas: cliNotas.trim() || null,
    }]);
    setCliNombre('');
    setCliTelefono('');
    setCliDireccion('');
    setCliNotas('');
    cargarTodo();
  }

  async function eliminarCliente(id) {
    if (!confirm('¿Eliminar este cliente?')) return;
    await supabase.from('clientes').delete().eq('id', id);
    cargarTodo();
  }

  // ---- VENTAS ----
  async function registrarVenta(e) {
    e.preventDefault();
    const prod = productos.find((p) => p.id === ventaProductoId);
    if (!prod) return;
    const cant = Math.max(1, Number(ventaCantidad) || 1);

    const { error } = await supabase.from('ventas').insert([{
      cliente_id: ventaClienteId || null,
      producto_id: prod.id,
      producto_nombre: prod.nombre,
      cantidad: cant,
      costo_unitario: Number(prod.costo_compra) || 0,
      precio_unitario: Number(ventaPrecio) || Number(prod.precio_venta) || 0,
      estado: ventaEstado,
    }]);

    if (!error && ventaEstado !== 'cancelado') {
      const nuevoStock = Math.max(0, (Number(prod.stock) || 0) - cant);
      await supabase.from('productos').update({ stock: nuevoStock }).eq('id', prod.id);
    }

    setVentaProductoId('');
    setVentaCantidad(1);
    setVentaPrecio('');
    setVentaEstado('pagado');
    cargarTodo();
  }

  async function cambiarEstadoVenta(id, estado) {
    await supabase.from('ventas').update({ estado }).eq('id', id);
    cargarTodo();
  }

  // ---- CÁLCULO DE REPORTES ----
  const ahora = new Date();
  const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
  const ventasValidas = ventas.filter((v) => v.estado !== 'cancelado');
  const ventasMes = ventasValidas.filter((v) => new Date(v.creado_en) >= inicioMes);
  const totalVendidoMes = ventasMes.reduce((s, v) => s + Number(v.total || 0), 0);
  const totalGananciaMes = ventasMes.reduce((s, v) => s + Number(v.ganancia || 0), 0);
  const totalCostoMes = totalVendidoMes - totalGananciaMes;
  const totalPendiente = ventas
    .filter((v) => v.estado === 'pendiente')
    .reduce((s, v) => s + Number(v.total || 0), 0);

  if (!session) {
    return (
      <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4">
        <form onSubmit={login} className="bg-white p-6 rounded-2xl shadow-sm border border-stone-200 w-full max-w-sm">
          <div className="flex items-center gap-2.5 mb-5">
            <img
              src="/logo.png"
              alt="Lumé Boutique"
              className="h-9 w-auto object-contain rounded-lg"
            />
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
                {[
                  { id: 'productos', label: 'Productos', icon: Package },
                  { id: 'categorias', label: 'Categorías', icon: FolderTree },
                  { id: 'clientes', label: 'Clientes', icon: Users },
                  { id: 'ventas', label: 'Ventas', icon: ShoppingCart },
                  { id: 'reportes', label: 'Reportes', icon: BarChart3 },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => { setSeccion(id); setDrawerOpen(false); }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      seccion === id ? 'bg-stone-900 text-white' : 'hover:bg-stone-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" /> {label}
                  </button>
                ))}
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

      <main className="max-w-5xl mx-auto p-4">
        {/* ---- SECCIÓN PRODUCTOS ---- */}
        {seccion === 'productos' && (
          <div className="space-y-6">
            <form onSubmit={guardarProducto} className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg flex items-center gap-2">
                  {editandoId ? <Pencil className="w-5 h-5 text-amber-600" /> : <Plus className="w-5 h-5 text-rose-600" />}
                  {editandoId ? 'Editar prenda' : 'Nueva prenda'}
                </h2>
                {editandoId && (
                  <button type="button" onClick={limpiarFormProducto} className="text-xs text-stone-500 hover:text-stone-800 underline">
                    Cancelar edición
                  </button>
                )}
              </div>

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
                    if (!editandoId) {
                      const sug = calcularPrecioSugerido(e.target.value);
                      setPrecioVenta(sug ? String(sug) : '');
                    }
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
                  <button
                    type="button"
                    onClick={() => setPrecioVenta(String(precioSugerido))}
                    className="text-xs text-rose-600 whitespace-nowrap hover:underline"
                    title="Usar precio sugerido"
                  >
                    Sug: <b>C$ {precioSugerido}</b>
                  </button>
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
                    {archivos.length > 0 ? `${archivos.length} archivo(s) listos` : 'Agregar fotos o videos'}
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

              {editandoId && mediaActual.length > 0 && (
                <div>
                  <p className="text-xs text-stone-500 mb-2">Fotos/videos actuales:</p>
                  <div className="flex flex-wrap gap-2">
                    {mediaActual.map((m) => (
                      <div key={m.id} className="relative w-16 h-20 rounded-lg overflow-hidden border">
                        {m.tipo === 'video' ? (
                          <video src={m.url} className="w-full h-full object-cover" />
                        ) : (
                          <img src={m.url} alt="" className="w-full h-full object-cover" />
                        )}
                        <button
                          type="button"
                          onClick={() => eliminarMedia(m.id)}
                          className="absolute top-0.5 right-0.5 bg-red-600 text-white rounded-full p-0.5"
                          title="Quitar"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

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
                {guardando ? 'Guardando...' : editandoId ? 'Actualizar prenda' : 'Guardar prenda'}
              </button>
            </form>

            {/* Lista de prendas */}
            <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden divide-y divide-stone-100">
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
                    <button onClick={() => iniciarEdicion(p)} className="p-2 rounded-lg hover:bg-amber-50 text-amber-600" title="Editar">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => toggleActivo(p)} className="p-2 rounded-lg hover:bg-stone-100" title="Mostrar/Ocultar">
                      {p.activo ? <Eye className="w-4 h-4 text-emerald-600" /> : <EyeOff className="w-4 h-4 text-stone-400" />}
                    </button>
                    <button onClick={() => eliminarProducto(p.id)} className="p-2 rounded-lg hover:bg-red-50 text-red-600" title="Eliminar">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ---- SECCIÓN CATEGORÍAS ---- */}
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

        {/* ---- SECCIÓN CLIENTES ---- */}
        {seccion === 'clientes' && (
          <div className="space-y-6">
            <form onSubmit={guardarCliente} className="bg-white p-5 rounded-2xl border border-stone-200 space-y-3">
              <h2 className="font-bold text-lg">Nuevo cliente</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <input type="text" placeholder="Nombre completo" value={cliNombre} onChange={(e) => setCliNombre(e.target.value)} className="px-3 py-2 border rounded-lg text-sm" required />
                <input type="text" placeholder="Teléfono / WhatsApp" value={cliTelefono} onChange={(e) => setCliTelefono(e.target.value)} className="px-3 py-2 border rounded-lg text-sm" />
                <input type="text" placeholder="Dirección (opcional)" value={cliDireccion} onChange={(e) => setCliDireccion(e.target.value)} className="px-3 py-2 border rounded-lg text-sm" />
                <input type="text" placeholder="Notas (opcional)" value={cliNotas} onChange={(e) => setCliNotas(e.target.value)} className="px-3 py-2 border rounded-lg text-sm" />
              </div>
              <button className="px-5 py-2 bg-stone-900 text-white rounded-lg text-sm font-medium">Guardar cliente</button>
            </form>
            <div className="bg-white rounded-2xl border border-stone-200 divide-y">
              {clientes.length === 0 ? (
                <p className="p-4 text-sm text-stone-500">Aún no hay clientes registrados.</p>
              ) : (
                clientes.map((c) => (
                  <div key={c.id} className="p-3 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-semibold">{c.nombre}</p>
                      <p className="text-xs text-stone-500">{c.telefono || 'Sin teléfono'} {c.direccion ? `· ${c.direccion}` : ''}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      {c.telefono && (
                        <a href={`https://wa.me/${c.telefono.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg">
                          <MessageCircle className="w-4 h-4" />
                        </a>
                      )}
                      <button onClick={() => eliminarCliente(c.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ---- SECCIÓN VENTAS ---- */}
        {seccion === 'ventas' && (
          <div className="space-y-6">
            <form onSubmit={registrarVenta} className="bg-white p-5 rounded-2xl border border-stone-200 space-y-3">
              <h2 className="font-bold text-lg">Registrar venta</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <select value={ventaClienteId} onChange={(e) => setVentaClienteId(e.target.value)} className="px-3 py-2 border rounded-lg text-sm bg-white">
                  <option value="">Cliente contado</option>
                  {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
                <select
                  value={ventaProductoId}
                  onChange={(e) => {
                    setVentaProductoId(e.target.value);
                    const p = productos.find((item) => item.id === e.target.value);
                    if (p) setVentaPrecio(String(p.precio_venta));
                  }}
                  className="px-3 py-2 border rounded-lg text-sm bg-white"
                  required
                >
                  <option value="">Selecciona prenda...</option>
                  {productos.map((p) => (
                    <option key={p.id} value={p.id}>{p.nombre} (Stock: {p.stock})</option>
                  ))}
                </select>
                <input type="number" min="1" placeholder="Cantidad" value={ventaCantidad} onChange={(e) => setVentaCantidad(e.target.value)} className="px-3 py-2 border rounded-lg text-sm" required />
                <input type="number" step="0.01" placeholder="Precio unitario (C$)" value={ventaPrecio} onChange={(e) => setVentaPrecio(e.target.value)} className="px-3 py-2 border rounded-lg text-sm" required />
                <select value={ventaEstado} onChange={(e) => setVentaEstado(e.target.value)} className="px-3 py-2 border rounded-lg text-sm bg-white">
                  <option value="pagado">Pagado</option>
                  <option value="pendiente">Pendiente (Crédito)</option>
                </select>
              </div>
              <button className="px-5 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700">
                Guardar venta y descontar stock
              </button>
            </form>

            <div className="bg-white rounded-2xl border border-stone-200 divide-y">
              {ventas.length === 0 ? (
                <p className="p-4 text-sm text-stone-500">Aún no hay ventas registradas.</p>
              ) : (
                ventas.map((v) => (
                  <div key={v.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <p className="font-semibold">{v.producto_nombre} × {v.cantidad}</p>
                      <p className="text-xs text-stone-500">
                        {v.clientes?.nombre || 'Contado'} · Total: <b>C$ {Number(v.total).toFixed(2)}</b> · Ganancia: <span className="text-emerald-600">C$ {Number(v.ganancia).toFixed(2)}</span>
                      </p>
                    </div>
                    <select
                      value={v.estado}
                      onChange={(e) => cambiarEstadoVenta(v.id, e.target.value)}
                      className="text-xs border rounded-lg px-2 py-1 bg-white"
                    >
                      <option value="pagado">Pagado</option>
                      <option value="pendiente">Pendiente</option>
                      <option value="cancelado">Cancelado</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ---- SECCIÓN REPORTES ---- */}
        {seccion === 'reportes' && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-stone-200">
              <p className="text-xs text-stone-500">Vendido este mes</p>
              <p className="text-2xl font-bold mt-1">C$ {totalVendidoMes.toFixed(2)}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-stone-200">
              <p className="text-xs text-stone-500">Costo / Inversión</p>
              <p className="text-2xl font-bold mt-1 text-stone-700">C$ {totalCostoMes.toFixed(2)}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-stone-200">
              <p className="text-xs text-stone-500">Ganancia neta (mes)</p>
              <p className="text-2xl font-bold mt-1 text-emerald-600">C$ {totalGananciaMes.toFixed(2)}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-stone-200">
              <p className="text-xs text-stone-500">Pendiente por cobrar</p>
              <p className="text-2xl font-bold mt-1 text-amber-600">C$ {totalPendiente.toFixed(2)}</p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
