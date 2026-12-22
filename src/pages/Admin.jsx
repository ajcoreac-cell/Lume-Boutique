import { useEffect, useState } from 'react';
import { supabase, calcularPrecioSugerido } from '../supabaseClient';
import {
  Menu, X, Package, FolderTree, Users, ShoppingCart, BarChart3,
  LogOut, Plus, Trash2, Pencil, Upload, Eye, EyeOff, MessageCircle,
  Printer, FileText, Star, Search, ClipboardList, Home
} from 'lucide-react';
import { Link } from 'react-router-dom';

// Comprime imágenes a WebP en el navegador antes de subirlas a Supabase
async function comprimirImagen(file, maxWidth = 1000, calidad = 0.8) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const nombreBase = file.name.replace(/\.[^/.]+$/, '');
          resolve(new File([blob], `${nombreBase}.webp`, { type: 'image/webp' }));
        },
        'image/webp',
        calidad
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };

    img.src = url;
  });
}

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
  const [facturas, setFacturas] = useState([]);
  const [ordenes, setOrdenes] = useState([]);

  // Configuración de envíos y retiro en local
  const [retiroActivo, setRetiroActivo] = useState(true);
  const [precioEnvioLocal, setPrecioEnvioLocal] = useState(0);
  const [precioEncomienda, setPrecioEncomienda] = useState(0);

  // Categoría
  const [nuevaCat, setNuevaCat] = useState('');

  // Producto (Crear / Editar) dentro de botón desplegable
  const [formProductoAbierto, setFormProductoAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [mediaActual, setMediaActual] = useState([]);
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [costoCompra, setCostoCompra] = useState('');
  const [precioVenta, setPrecioVenta] = useState('');
  const [tallas, setTallas] = useState('');
  const [colores, setColores] = useState('');
  const [stock, setStock] = useState(1);

  // Variantes por Talla + Color + Stock
  const [variantes, setVariantes] = useState([]); // [{ talla, color, stock }]
  const [varTalla, setVarTalla] = useState('');
  const [varColor, setVarColor] = useState('');
  const [varStock, setVarStock] = useState(1);

  const [archivos, setArchivos] = useState([]);
  const [guardando, setGuardando] = useState(false);

  // Búsqueda y orden en Admin
  const [busquedaAdmin, setBusquedaAdmin] = useState('');
  const [ordenAdmin, setOrdenAdmin] = useState('destacados');

  // Cliente
  const [cliNombre, setCliNombre] = useState('');
  const [cliTelefono, setCliTelefono] = useState('');
  const [cliDireccion, setCliDireccion] = useState('');
  const [cliNotas, setCliNotas] = useState('');

  // Venta Multi-Prenda (Factura)
  const [ventaClienteId, setVentaClienteId] = useState('');
  const [ventaEstado, setVentaEstado] = useState('pagado');
  const [ventaNotas, setVentaNotas] = useState('');
  const [descuentoTipo, setDescuentoTipo] = useState('monto');
  const [descuentoValor, setDescuentoValor] = useState('');
  const [itemsFactura, setItemsFactura] = useState([]);
  const [selProductoId, setSelProductoId] = useState('');
  const [selCantidad, setSelCantidad] = useState(1);
  const [selPrecio, setSelPrecio] = useState('');
  const [facturaVista, setFacturaVista] = useState(null);

  const precioSugerido = calcularPrecioSugerido(costoCompra);
  const ordenesPendientesCount = ordenes.filter((o) => o.estado === 'pendiente').length;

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
    const [
      { data: cats },
      { data: prods },
      { data: clis },
      { data: vts },
      { data: facs },
      { data: ords },
      { data: conf },
    ] = await Promise.all([
      supabase.from('categorias').select('*').order('nombre', { ascending: true }),
      supabase
        .from('productos')
        .select('*, categorias(nombre), producto_media(*)')
        .order('destacado', { ascending: false })
        .order('nombre', { ascending: true }),
      supabase.from('clientes').select('*').order('nombre', { ascending: true }),
      supabase.from('ventas').select('*, clientes(nombre)').order('creado_en', { ascending: false }),
      supabase.from('facturas').select('*, clientes(nombre, telefono, direccion), ventas(*)').order('creado_en', { ascending: false }),
      supabase.from('ordenes').select('*').order('creado_en', { ascending: false }),
      supabase.from('configuracion').select('*').eq('id', 1).maybeSingle(),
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
    if (facs) setFacturas(facs);
    if (ords) setOrdenes(ords);
    if (conf) {
      setRetiroActivo(Boolean(conf.retiro_tienda_activo));
      setPrecioEnvioLocal(Number(conf.precio_envio_local || 0));
      setPrecioEncomienda(Number(conf.precio_encomienda || 0));
    }
  }

  async function login(e) {
    e.preventDefault();
    setAuthError('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setAuthError(error.message);
  }

  // ---- CONFIGURACIÓN DE ENVÍOS Y RETIRO EN LOCAL ----
  async function guardarConfiguracion(
    nuevoRetiro = retiroActivo,
    nuevoLocal = precioEnvioLocal,
    nuevaEnc = precioEncomienda
  ) {
    const { error } = await supabase
      .from('configuracion')
      .upsert({
        id: 1,
        retiro_tienda_activo: nuevoRetiro,
        precio_envio_local: Number(nuevoLocal) || 0,
        precio_encomienda: Number(nuevaEnc) || 0,
        actualizado_en: new Date().toISOString(),
      });
    if (error) {
      alert('No se pudo guardar la configuración: ' + error.message);
      return;
    }
    setRetiroActivo(nuevoRetiro);
    setPrecioEnvioLocal(Number(nuevoLocal) || 0);
    setPrecioEncomienda(Number(nuevaEnc) || 0);
    alert('Configuración guardada');
  }

  // ---- ÓRDENES DE PEDIDO ----
  async function cambiarEstadoOrden(id, estado) {
    await supabase.from('ordenes').update({ estado }).eq('id', id);
    setOrdenes((prev) => prev.map((o) => (o.id === id ? { ...o, estado } : o)));
  }

  async function eliminarOrden(id) {
    if (!confirm('¿Eliminar esta orden de pedido?')) return;
    await supabase.from('ordenes').delete().eq('id', id);
    setOrdenes((prev) => prev.filter((o) => o.id !== id));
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

  // ---- VARIANTES ----
  function agregarVariante() {
    const t = varTalla.trim();
    const c = varColor.trim();
    const s = Math.max(0, Number(varStock) || 0);
    if (!t && !c) return;

    setVariantes((prev) => {
      const idx = prev.findIndex(
        (v) => v.talla.toLowerCase() === t.toLowerCase() && v.color.toLowerCase() === c.toLowerCase()
      );
      if (idx >= 0) {
        const copia = [...prev];
        copia[idx] = { talla: t, color: c, stock: s };
        return copia;
      }
      return [...prev, { talla: t, color: c, stock: s }];
    });
    setVarTalla('');
    setVarColor('');
    setVarStock(1);
  }

  function actualizarStockVariante(idx, nuevoStock) {
    setVariantes((prev) =>
      prev.map((v, i) => (i === idx ? { ...v, stock: Math.max(0, Number(nuevoStock) || 0) } : v))
    );
  }

  function eliminarVariante(idx) {
    setVariantes((prev) => prev.filter((_, i) => i !== idx));
  }

  // ---- PRODUCTOS ----
  function limpiarFormProducto() {
    setEditandoId(null);
    setMediaActual([]);
    setCodigo('');
    setNombre('');
    setDescripcion('');
    setCategoriaId('');
    setCostoCompra('');
    setPrecioVenta('');
    setTallas('');
    setColores('');
    setStock(1);
    setVariantes([]);
    setVarTalla('');
    setVarColor('');
    setVarStock(1);
    setArchivos([]);
    setFormProductoAbierto(false);
  }

  function iniciarEdicion(prod) {
    setEditandoId(prod.id);
    setMediaActual(prod.producto_media || []);
    setCodigo(prod.codigo || '');
    setNombre(prod.nombre || '');
    setDescripcion(prod.descripcion || '');
    setCategoriaId(prod.categoria_id || '');
    setCostoCompra(String(prod.costo_compra ?? ''));
    setPrecioVenta(String(prod.precio_venta ?? ''));
    setTallas((prod.tallas || []).join(', '));
    setColores((prod.colores || []).join(', '));
    setStock(prod.stock ?? 0);
    setVariantes(Array.isArray(prod.variantes) ? prod.variantes : []);
    setVarTalla('');
    setVarColor('');
    setVarStock(1);
    setArchivos([]);
    setFormProductoAbierto(true);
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

    const usaVariantes = variantes.length > 0;
    const tallasFinal = usaVariantes
      ? [...new Set(variantes.map((v) => v.talla).filter(Boolean))]
      : tallas.split(',').map((s) => s.trim()).filter(Boolean);
    const coloresFinal = usaVariantes
      ? [...new Set(variantes.map((v) => v.color).filter(Boolean))]
      : colores.split(',').map((s) => s.trim()).filter(Boolean);
    const stockFinal = usaVariantes
      ? variantes.reduce((s, v) => s + (Number(v.stock) || 0), 0)
      : Number(stock) || 0;

    const payload = {
      codigo: codigo.trim() || null,
      nombre: nombre.trim(),
      descripcion: descripcion.trim() || null,
      categoria_id: categoriaId || null,
      costo_compra: Number(costoCompra) || 0,
      precio_venta: Number(precioVenta) || precioSugerido,
      tallas: tallasFinal,
      colores: coloresFinal,
      stock: stockFinal,
      variantes: usaVariantes ? variantes : [],
    };

    let productoId = editandoId;
    if (editandoId) {
      await supabase.from('productos').update(payload).eq('id', editandoId);
    } else {
      const { data: prod } = await supabase.from('productos').insert([{ ...payload, activo: true }]).select().single();
      productoId = prod?.id;
    }

    if (productoId && archivos.length > 0) {
      const ordenBase = mediaActual.length;
      for (let i = 0; i < archivos.length; i++) {
        const original = archivos[i];
        const esVideo = original.type.startsWith('video/');
        const file = esVideo ? original : await comprimirImagen(original);
        const ext = esVideo ? original.name.split('.').pop() : 'webp';
        const filePath = `${productoId}/${Date.now()}_${i}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('catalogo')
          .upload(filePath, file, { contentType: file.type });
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
    const nuevoEstado = !prod.activo;
    const { error } = await supabase.from('productos').update({ activo: nuevoEstado }).eq('id', prod.id);
    if (error) {
      alert('No se pudo cambiar la visibilidad: ' + error.message);
      return;
    }
    setProductos((prev) =>
      prev.map((item) => (item.id === prod.id ? { ...item, activo: nuevoEstado } : item))
    );
  }

  async function toggleDestacado(prod) {
    const nuevoEstado = !prod.destacado;
    const { error } = await supabase
      .from('productos')
      .update({ destacado: nuevoEstado })
      .eq('id', prod.id);
    if (error) {
      alert('No se pudo destacar: ' + error.message);
      return;
    }
    setProductos((prev) =>
      prev.map((item) => (item.id === prod.id ? { ...item, destacado: nuevoEstado } : item))
    );
  }

  async function toggleEnInicio(prod) {
    const nuevoEstado = !prod.en_inicio;
    const { error } = await supabase
      .from('productos')
      .update({ en_inicio: nuevoEstado })
      .eq('id', prod.id);
    if (error) {
      alert('No se pudo actualizar: ' + error.message);
      return;
    }
    setProductos((prev) =>
      prev.map((item) => (item.id === prod.id ? { ...item, en_inicio: nuevoEstado } : item))
    );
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

  // ---- VENTAS MULTI-PRENDA Y FACTURACIÓN ----
  function agregarItemFactura() {
    const prod = productos.find((p) => p.id === selProductoId);
    if (!prod) return;
    const cant = Math.max(1, Number(selCantidad) || 1);
    const precio = Number(prod.precio_venta) || 0;
    const nombreConCodigo = prod.codigo ? `${prod.nombre} (${prod.codigo})` : prod.nombre;

    setItemsFactura((prev) => [
      ...prev,
      {
        uid: `${Date.now()}_${Math.random()}`,
        producto_id: prod.id,
        producto_nombre: nombreConCodigo,
        cantidad: cant,
        costo_unitario: Number(prod.costo_compra) || 0,
        precio_unitario: precio,
      },
    ]);
    setSelProductoId('');
    setSelCantidad(1);
    setSelPrecio('');
  }

  function quitarItemFactura(uid) {
    setItemsFactura((prev) => prev.filter((i) => i.uid !== uid));
  }

  const subtotalFactura = itemsFactura.reduce((s, i) => s + i.cantidad * i.precio_unitario, 0);
  const valorDescNum = Math.max(0, Number(descuentoValor) || 0);
  const descuentoAplicado =
    descuentoTipo === 'porcentaje'
      ? Math.min(subtotalFactura, subtotalFactura * (valorDescNum / 100))
      : Math.min(subtotalFactura, valorDescNum);
  const totalFacturaActual = Math.max(0, subtotalFactura - descuentoAplicado);

  async function guardarFactura(e) {
    e.preventDefault();
    if (itemsFactura.length === 0) return;

    const { data: fac, error: facErr } = await supabase
      .from('facturas')
      .insert([{
        cliente_id: ventaClienteId || null,
        subtotal: subtotalFactura,
        descuento: descuentoAplicado,
        total: totalFacturaActual,
        estado: ventaEstado,
        notas: ventaNotas.trim() || null,
      }])
      .select('*, clientes(nombre, telefono, direccion)')
      .single();

    if (facErr || !fac) return;

    const factor = subtotalFactura > 0 ? totalFacturaActual / subtotalFactura : 1;

    const filasVentas = itemsFactura.map((i) => ({
      factura_id: fac.id,
      cliente_id: ventaClienteId || null,
      producto_id: i.producto_id,
      producto_nombre: i.producto_nombre,
      cantidad: i.cantidad,
      costo_unitario: i.costo_unitario,
      precio_unitario: Number((i.precio_unitario * factor).toFixed(2)),
      estado: ventaEstado,
    }));

    const { data: vtsInsertadas } = await supabase.from('ventas').insert(filasVentas).select();

    if (ventaEstado !== 'cancelado') {
      for (const i of itemsFactura) {
        const prod = productos.find((p) => p.id === i.producto_id);
        if (prod) {
          const nuevoStock = Math.max(0, (Number(prod.stock) || 0) - i.cantidad);
          await supabase.from('productos').update({ stock: nuevoStock }).eq('id', prod.id);
        }
      }
    }

    setItemsFactura([]);
    setVentaClienteId('');
    setVentaEstado('pagado');
    setVentaNotas('');
    setDescuentoValor('');
    await cargarTodo();
    setFacturaVista({ ...fac, ventas: vtsInsertadas || filasVentas });
  }

  async function cambiarEstadoFactura(facId, estado) {
    await Promise.all([
      supabase.from('facturas').update({ estado }).eq('id', facId),
      supabase.from('ventas').update({ estado }).eq('factura_id', facId),
    ]);
    cargarTodo();
  }

  // ---- REPORTES ----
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

  // ---- FILTRO Y ORDEN EN ADMIN ----
  const productosFiltrados = [...productos]
    .filter((p) => {
      const q = busquedaAdmin.trim().toLowerCase();
      if (!q) return true;
      return (
        (p.nombre || '').toLowerCase().includes(q) ||
        (p.codigo || '').toLowerCase().includes(q) ||
        (p.categorias?.nombre || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      switch (ordenAdmin) {
        case 'az':
          return (a.nombre || '').localeCompare(b.nombre || '');
        case 'za':
          return (b.nombre || '').localeCompare(a.nombre || '');
        case 'codigo':
          return (a.codigo || '').localeCompare(b.codigo || '');
        case 'recientes':
          return new Date(b.creado_en) - new Date(a.creado_en);
        case 'stock_asc':
          return (Number(a.stock) || 0) - (Number(b.stock) || 0);
        case 'precio_asc':
          return (Number(a.precio_venta) || 0) - (Number(b.precio_venta) || 0);
        case 'precio_desc':
          return (Number(b.precio_venta) || 0) - (Number(a.precio_venta) || 0);
        case 'destacados':
        default:
          if (Boolean(b.destacado) !== Boolean(a.destacado)) {
            return b.destacado ? 1 : -1;
          }
          return (a.nombre || '').localeCompare(b.nombre || '');
      }
    });

  if (!session) {
    return (
      <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4">
        <form onSubmit={login} className="bg-white p-6 rounded-2xl shadow-sm border border-stone-200 w-full max-w-sm">
          <div className="flex items-center gap-2.5 mb-5">
            <img src="/logo.png" alt="Lumé Boutique" className="h-9 w-auto object-contain rounded-lg" />
            <h1 className="text-xl font-bold">Lumé Boutique · Admin</h1>
          </div>
          {authError && <p className="text-sm text-red-600 mb-3">{authError}</p>}
          <input type="email" placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full mb-3 px-3 py-2 border rounded-lg text-sm" required />
          <input type="password" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full mb-4 px-3 py-2 border rounded-lg text-sm" required />
          <button className="w-full py-2.5 bg-stone-900 text-white rounded-lg font-medium hover:bg-stone-800">Ingresar</button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 overflow-x-hidden text-left">
      <header className="bg-white border-b border-stone-200 px-4 py-3 flex items-center justify-between sticky top-0 z-30 print:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <button onClick={() => setDrawerOpen(true)} className="p-2 rounded-lg hover:bg-stone-100 shrink-0 relative">
            <Menu className="w-5 h-5" />
            {ordenesPendientesCount > 0 && (
              <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-rose-600 rounded-full" />
            )}
          </button>
          <h1 className="font-bold text-lg truncate">Lumé Boutique · Gestión</h1>
        </div>
        <Link to="/" className="text-sm text-rose-600 font-medium hover:underline shrink-0">Ver catálogo →</Link>
      </header>

      {/* Menú lateral */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex print:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <aside className="relative bg-white w-64 max-w-[80%] h-full shadow-xl p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6">
                <span className="font-bold text-lg">Menú</span>
                <button onClick={() => setDrawerOpen(false)} className="p-1"><X className="w-5 h-5" /></button>
              </div>
              <nav className="space-y-1">
                {[
                  { id: 'ordenes', label: 'Órdenes de pedido', icon: ClipboardList, badge: ordenesPendientesCount },
                  { id: 'productos', label: 'Productos', icon: Package },
                  { id: 'categorias', label: 'Categorías', icon: FolderTree },
                  { id: 'clientes', label: 'Clientes', icon: Users },
                  { id: 'ventas', label: 'Ventas / Facturas', icon: ShoppingCart },
                  { id: 'reportes', label: 'Reportes', icon: BarChart3 },
                ].map(({ id, label, icon: Icon, badge }) => (
                  <button
                    key={id}
                    onClick={() => { setSeccion(id); setDrawerOpen(false); }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium ${
                      seccion === id ? 'bg-stone-900 text-white' : 'hover:bg-stone-100'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" /> {label}
                    </span>
                    {badge > 0 && (
                      <span className="px-2 py-0.5 text-[11px] font-bold bg-rose-600 text-white rounded-full">
                        {badge}
                      </span>
                    )}
                  </button>
                ))}
              </nav>
            </div>
            <button onClick={() => supabase.auth.signOut()} className="flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg">
              <LogOut className="w-4 h-4" /> Cerrar sesión
            </button>
          </aside>
        </div>
      )}

      <main className="max-w-5xl mx-auto p-4 print:hidden">
        {/* ---- ÓRDENES DE PEDIDO + CONFIGURACIÓN DE ENVÍOS ---- */}
        {seccion === 'ordenes' && (
          <div className="space-y-4">
            <h2 className="font-bold text-lg flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-rose-600" /> Órdenes de pedido recibidas
            </h2>

            {/* Configuración de Envíos y Retiro en local */}
            <div className="bg-white p-4 rounded-2xl border border-stone-200 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm">Retiro en local / tienda</p>
                  <p className="text-xs text-stone-500">
                    {retiroActivo
                      ? 'Habilitado: los clientes pueden elegir retirar en el local.'
                      : 'Deshabilitado: solo se muestra envío local y encomienda.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => guardarConfiguracion(!retiroActivo, precioEnvioLocal, precioEncomienda)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition shrink-0 ${
                    retiroActivo
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-stone-200 text-stone-700 hover:bg-stone-300'
                  }`}
                >
                  {retiroActivo ? 'Habilitado' : 'Deshabilitado'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-stone-100 items-end">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">Precio envío local (C$)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={precioEnvioLocal}
                    onChange={(e) => setPrecioEnvioLocal(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">Precio encomienda (C$)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={precioEncomienda}
                    onChange={(e) => setPrecioEncomienda(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => guardarConfiguracion(retiroActivo, precioEnvioLocal, precioEncomienda)}
                  className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-sm font-medium"
                >
                  Guardar precios
                </button>
              </div>
            </div>

            {ordenes.length === 0 ? (
              <div className="bg-white p-8 rounded-2xl border border-stone-200 text-center text-sm text-stone-500">
                Aún no hay órdenes de pedido desde el catálogo.
              </div>
            ) : (
              <div className="space-y-3">
                {ordenes.map((o) => {
                  const telLimpio = (o.cliente_telefono || '').replace(/\D/g, '');
                  const etiquetaEntrega =
                    o.tipo_entrega === 'retiro' ? 'Retiro en tienda' :
                    o.tipo_entrega === 'envio_local' ? 'Envío local' :
                    `Encomienda (${o.departamento || 'Por confirmar'})`;

                  return (
                    <div key={o.id} className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-sm">
                            Orden #{String(o.numero).padStart(4, '0')} · {o.cliente_nombre}
                          </p>
                          <p className="text-xs text-stone-500">
                            {new Date(o.creado_en).toLocaleString()} · Tel: <b>{o.cliente_telefono}</b>
                          </p>
                          <p className="text-xs text-stone-600 mt-0.5">
                            <b>Entrega:</b> {etiquetaEntrega}
                            {o.direccion ? ` — ${o.direccion}` : ''}
                          </p>
                          {o.observaciones && (
                            <p className="text-xs text-amber-700 bg-amber-50 px-2 py-1 rounded mt-1">
                              <b>Obs:</b> {o.observaciones}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {telLimpio && (
                            <a
                              href={`https://wa.me/${telLimpio.length === 8 ? '505' + telLimpio : telLimpio}`}
                              target="_blank"
                              rel="noreferrer"
                              className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg border border-emerald-200"
                              title="Escribir al cliente"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          )}
                          <select
                            value={o.estado}
                            onChange={(e) => cambiarEstadoOrden(o.id, e.target.value)}
                            className="text-xs border rounded-lg px-2 py-1.5 bg-white font-medium"
                          >
                            <option value="pendiente">Pendiente</option>
                            <option value="contactado">Contactado</option>
                            <option value="facturado">Facturado</option>
                            <option value="cancelado">Cancelado</option>
                          </select>
                          <button
                            onClick={() => eliminarOrden(o.id)}
                            className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                            title="Eliminar orden"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="bg-stone-50 rounded-xl p-2.5 divide-y divide-stone-200 text-xs">
                        {(o.items || []).map((item, idx) => (
                          <div key={idx} className="py-1.5 flex justify-between gap-2">
                            <span>
                              <b>{item.cantidad}×</b> {item.nombre}
                              {item.codigo ? ` (${item.codigo})` : ''}
                              {item.talla ? ` · Talla: ${item.talla}` : ''}
                              {item.color ? ` · Color: ${item.color}` : ''}
                            </span>
                            <span className="font-semibold shrink-0">
                              C$ {(Number(item.cantidad) * Number(item.precio)).toFixed(2)}
                            </span>
                          </div>
                        ))}
                        <div className="pt-2 flex justify-between font-bold text-sm">
                          <span>Total estimado:</span>
                          <span className="text-rose-600">C$ {Number(o.total).toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ---- PRODUCTOS ---- */}
        {seccion === 'productos' && (
          <div className="space-y-6">
            {/* Botón desplegable para crear nuevo producto */}
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold text-lg">Productos ({productos.length})</h2>
              <button
                type="button"
                onClick={() => {
                  if (formProductoAbierto && !editandoId) {
                    setFormProductoAbierto(false);
                  } else {
                    limpiarFormProducto();
                    setFormProductoAbierto(true);
                  }
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-medium flex items-center gap-1.5 transition"
              >
                {formProductoAbierto && !editandoId ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {formProductoAbierto && !editandoId ? 'Cerrar formulario' : 'Nuevo producto'}
              </button>
            </div>

            {formProductoAbierto && (
              <form onSubmit={guardarProducto} className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200 shadow-sm space-y-4 overflow-hidden">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-lg flex items-center gap-2">
                    {editandoId ? <Pencil className="w-5 h-5 text-amber-600" /> : <Plus className="w-5 h-5 text-rose-600" />}
                    {editandoId ? 'Editar prenda' : 'Nueva prenda'}
                  </h2>
                  <button type="button" onClick={limpiarFormProducto} className="text-xs text-stone-500 underline">
                    {editandoId ? 'Cancelar edición' : 'Cerrar'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input type="text" placeholder="Código (ej. BS03-8464)" value={codigo} onChange={(e) => setCodigo(e.target.value)} className="w-full min-w-0 px-3 py-2 border rounded-lg text-sm" />
                  <input type="text" placeholder="Nombre de la prenda" value={nombre} onChange={(e) => setNombre(e.target.value)} className="w-full min-w-0 px-3 py-2 border rounded-lg text-sm" required />
                  <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} className="w-full min-w-0 px-3 py-2 border rounded-lg text-sm bg-white">
                    <option value="">Sin categoría</option>
                    {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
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
                    className="w-full min-w-0 px-3 py-2 border rounded-lg text-sm"
                    required
                  />
                  <div className="flex items-center gap-2 min-w-0 sm:col-span-2">
                    <input type="number" step="0.01" placeholder="Precio de venta (C$)" value={precioVenta} onChange={(e) => setPrecioVenta(e.target.value)} className="w-full min-w-0 px-3 py-2 border rounded-lg text-sm" required />
                    <button type="button" onClick={() => setPrecioVenta(String(precioSugerido))} className="text-xs text-rose-600 whitespace-nowrap hover:underline shrink-0">
                      Sug: <b>C$ {precioSugerido}</b>
                    </button>
                  </div>

                  {/* Sección de Variantes por Talla + Color + Stock */}
                  <div className="sm:col-span-2 p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2.5">
                    <p className="text-xs font-semibold text-stone-600">
                      Variantes por Talla y Color (recomendado):
                    </p>
                    <div className="grid grid-cols-12 gap-2">
                      <input
                        type="text"
                        placeholder="Talla (S, M, L)"
                        value={varTalla}
                        onChange={(e) => setVarTalla(e.target.value)}
                        className="col-span-4 px-2.5 py-2 border rounded-lg text-xs bg-white"
                      />
                      <input
                        type="text"
                        placeholder="Color (Negro)"
                        value={varColor}
                        onChange={(e) => setVarColor(e.target.value)}
                        className="col-span-4 px-2.5 py-2 border rounded-lg text-xs bg-white"
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder="Stock"
                        value={varStock}
                        onChange={(e) => setVarStock(e.target.value)}
                        className="col-span-2 px-2 py-2 border rounded-lg text-xs bg-white"
                      />
                      <button
                        type="button"
                        onClick={agregarVariante}
                        className="col-span-2 bg-stone-900 text-white rounded-lg text-xs font-medium hover:bg-stone-800 flex items-center justify-center"
                        title="Agregar variante"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    {variantes.length > 0 ? (
                      <div className="space-y-1.5 pt-1">
                        {variantes.map((v, idx) => (
                          <div key={idx} className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-lg border text-xs">
                            <span className="truncate font-medium">
                              {v.talla || 'Única'} · {v.color || 'Estándar'}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-stone-500">Stock:</span>
                              <input
                                type="number"
                                min="0"
                                value={v.stock}
                                onChange={(e) => actualizarStockVariante(idx, e.target.value)}
                                className="w-14 px-1.5 py-0.5 border rounded text-center"
                              />
                              <button
                                type="button"
                                onClick={() => eliminarVariante(idx)}
                                className="text-red-500 p-0.5"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                        <p className="text-[11px] text-stone-500 pt-0.5">
                          Stock total calculado: <b>{variantes.reduce((s, v) => s + (Number(v.stock) || 0), 0)}</b>
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-stone-200">
                        <input type="text" placeholder="Tallas (si no usas variantes)" value={tallas} onChange={(e) => setTallas(e.target.value)} className="px-2.5 py-1.5 border rounded-lg text-xs bg-white" />
                        <input type="text" placeholder="Colores (si no usas variantes)" value={colores} onChange={(e) => setColores(e.target.value)} className="px-2.5 py-1.5 border rounded-lg text-xs bg-white" />
                        <input type="number" min="0" placeholder="Stock general" value={stock} onChange={(e) => setStock(e.target.value)} className="px-2.5 py-1.5 border rounded-lg text-xs bg-white" />
                      </div>
                    )}
                  </div>

                  <label className="w-full min-w-0 sm:col-span-2 flex items-center gap-2 px-3 py-2 border border-dashed rounded-lg text-sm cursor-pointer hover:bg-stone-50">
                    <Upload className="w-4 h-4 text-stone-500 shrink-0" />
                    <span className="truncate">
                      {archivos.length > 0 ? `${archivos.length} archivo(s) (se comprimirán a WebP)` : 'Agregar fotos o videos (compresión automática)'}
                    </span>
                    <input type="file" multiple accept="image/*,video/*" onChange={(e) => setArchivos(Array.from(e.target.files))} className="hidden" />
                  </label>
                </div>
                {editandoId && mediaActual.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {mediaActual.map((m) => (
                      <div key={m.id} className="relative w-16 h-20 rounded-lg overflow-hidden border">
                        {m.tipo === 'video' ? <video src={m.url} className="w-full h-full object-cover" /> : <img src={m.url} alt="" className="w-full h-full object-cover" />}
                        <button type="button" onClick={() => eliminarMedia(m.id)} className="absolute top-0.5 right-0.5 bg-red-600 text-white rounded-full p-0.5"><X className="w-3 h-3" /></button>
                      </div>
                    ))}
                  </div>
                )}
                <textarea placeholder="Descripción (opcional)" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows="2" className="w-full min-w-0 px-3 py-2 border rounded-lg text-sm" />
                <button disabled={guardando} className="w-full sm:w-auto px-5 py-2.5 bg-stone-900 text-white rounded-xl text-sm font-medium disabled:opacity-50">
                  {guardando ? 'Comprimiendo y guardando...' : editandoId ? 'Actualizar prenda' : 'Guardar prenda'}
                </button>
              </form>
            )}

            {/* Barra de búsqueda y selector de orden */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por código, prenda o categoría..."
                  value={busquedaAdmin}
                  onChange={(e) => setBusquedaAdmin(e.target.value)}
                  className="w-full min-w-0 pl-9 pr-4 py-2 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
              <select
                value={ordenAdmin}
                onChange={(e) => setOrdenAdmin(e.target.value)}
                className="w-full sm:w-auto px-3 py-2 text-sm bg-white border border-stone-200 rounded-xl shrink-0"
              >
                <option value="destacados">Destacados primero (A–Z)</option>
                <option value="az">Nombre (A–Z)</option>
                <option value="za">Nombre (Z–A)</option>
                <option value="codigo">Código (A–Z)</option>
                <option value="recientes">Más recientes</option>
                <option value="stock_asc">Menor stock primero</option>
                <option value="precio_asc">Precio: menor a mayor</option>
                <option value="precio_desc">Precio: mayor a menor</option>
              </select>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden divide-y divide-stone-100">
              {productosFiltrados.length === 0 ? (
                <p className="p-4 text-sm text-stone-500 text-center">No se encontraron prendas con esa búsqueda.</p>
              ) : (
                productosFiltrados.map((p) => (
                  <div key={p.id} className={`p-3 flex items-center justify-between gap-3 ${!p.activo ? 'opacity-60 bg-stone-50' : ''}`}>
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-12 h-14 bg-stone-100 rounded-lg overflow-hidden shrink-0">
                        {p.producto_media?.[0] && (p.producto_media[0].tipo === 'video' ? <video src={p.producto_media[0].url} className="w-full h-full object-cover" /> : <img src={p.producto_media[0].url} alt="" loading="lazy" className="w-full h-full object-cover" />)}
                      </div>
                      <div className="min-w-0 flex-1 text-left">
                        <p className="font-semibold text-sm truncate">
                          {p.nombre} {!p.activo && <span className="text-[10px] font-normal text-stone-500">(Oculto)</span>}
                        </p>
                        {p.codigo && (
                          <p className="text-[11px] text-stone-400 font-mono">Cód: {p.codigo}</p>
                        )}
                        <p className="text-xs text-stone-500">Costo: C$ {p.costo_compra} · Venta: <b className="text-rose-600">C$ {p.precio_venta}</b> · Stock: {p.stock}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleEnInicio(p)}
                        className={`p-2 rounded-lg transition ${
                          p.en_inicio
                            ? 'bg-rose-50 text-rose-600'
                            : 'text-stone-400 hover:bg-stone-100'
                        }`}
                        title={p.en_inicio ? 'Quitar de la página principal' : 'Mostrar en la página principal'}
                      >
                        <Home className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleDestacado(p)}
                        className="p-2 rounded-lg hover:bg-amber-50 transition"
                        title={p.destacado ? 'Quitar de destacados' : 'Destacar en el banner'}
                      >
                        <Star
                          className="w-4 h-4"
                          fill={p.destacado ? '#f59e0b' : 'none'}
                          stroke={p.destacado ? '#f59e0b' : '#a8a29e'}
                        />
                      </button>
                      <button onClick={() => iniciarEdicion(p)} className="p-2 rounded-lg hover:bg-amber-50 text-amber-600" title="Editar"><Pencil className="w-4 h-4" /></button>
                      <button
                        type="button"
                        onClick={() => toggleActivo(p)}
                        className="p-2 rounded-lg hover:bg-stone-100"
                        title={p.activo ? 'Ocultar de la tienda' : 'Mostrar en la tienda'}
                      >
                        {p.activo ? <Eye className="w-4 h-4 text-emerald-600" /> : <EyeOff className="w-4 h-4 text-stone-400" />}
                      </button>
                      <button onClick={() => eliminarProducto(p.id)} className="p-2 rounded-lg hover:bg-red-50 text-red-600" title="Eliminar"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ---- CATEGORÍAS ---- */}
        {seccion === 'categorias' && (
          <div className="bg-white p-5 rounded-2xl border border-stone-200 max-w-md space-y-4">
            <h2 className="font-bold text-lg">Categorías</h2>
            <form onSubmit={crearCategoria} className="flex gap-2">
              <input type="text" placeholder="Ej. Vestidos, Blusas..." value={nuevaCat} onChange={(e) => setNuevaCat(e.target.value)} className="flex-1 min-w-0 px-3 py-2 border rounded-lg text-sm" />
              <button className="px-4 py-2 bg-stone-900 text-white rounded-lg text-sm shrink-0">Agregar</button>
            </form>
            <div className="divide-y">
              {categorias.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between text-sm">
                  <span>{c.nombre}</span>
                  <button onClick={() => eliminarCategoria(c.id)} className="text-red-500 p-1"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ---- CLIENTES ---- */}
        {seccion === 'clientes' && (
          <div className="space-y-6">
            <form onSubmit={guardarCliente} className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200 space-y-3 overflow-hidden">
              <h2 className="font-bold text-lg">Nuevo cliente</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input type="text" placeholder="Nombre completo" value={cliNombre} onChange={(e) => setCliNombre(e.target.value)} className="w-full min-w-0 px-3 py-2 border rounded-lg text-sm" required />
                <input type="text" placeholder="Teléfono / WhatsApp" value={cliTelefono} onChange={(e) => setCliTelefono(e.target.value)} className="w-full min-w-0 px-3 py-2 border rounded-lg text-sm" />
                <input type="text" placeholder="Dirección (opcional)" value={cliDireccion} onChange={(e) => setCliDireccion(e.target.value)} className="w-full min-w-0 px-3 py-2 border rounded-lg text-sm" />
                <input type="text" placeholder="Notas (opcional)" value={cliNotas} onChange={(e) => setCliNotas(e.target.value)} className="w-full min-w-0 px-3 py-2 border rounded-lg text-sm" />
              </div>
              <button className="w-full sm:w-auto px-5 py-2 bg-stone-900 text-white rounded-lg text-sm font-medium">Guardar cliente</button>
            </form>
            <div className="bg-white rounded-2xl border border-stone-200 divide-y">
              {clientes.length === 0 ? (
                <p className="p-4 text-sm text-stone-500">Aún no hay clientes registrados.</p>
              ) : (
                clientes.map((c) => (
                  <div key={c.id} className="p-3 flex items-center justify-between text-sm">
                    <div className="min-w-0 text-left">
                      <p className="font-semibold truncate">{c.nombre}</p>
                      <p className="text-xs text-stone-500 truncate">{c.telefono || 'Sin teléfono'} {c.direccion ? `· ${c.direccion}` : ''}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {c.telefono && (
                        <a href={`https://wa.me/${c.telefono.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg"><MessageCircle className="w-4 h-4" /></a>
                      )}
                      <button onClick={() => eliminarCliente(c.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ---- VENTAS / FACTURACIÓN MULTI-PRENDA ---- */}
        {seccion === 'ventas' && (
          <div className="space-y-6">
            <form onSubmit={guardarFactura} className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200 space-y-4 overflow-hidden">
              <h2 className="font-bold text-lg flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-600 shrink-0" /> Nueva factura / venta
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={ventaClienteId}
                  onChange={(e) => setVentaClienteId(e.target.value)}
                  className="w-full min-w-0 px-3 py-2 border rounded-lg text-sm bg-white"
                >
                  <option value="">Cliente contado</option>
                  {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
                <select
                  value={ventaEstado}
                  onChange={(e) => setVentaEstado(e.target.value)}
                  className="w-full min-w-0 px-3 py-2 border rounded-lg text-sm bg-white"
                >
                  <option value="pagado">Pagado</option>
                  <option value="pendiente">Pendiente (Crédito)</option>
                </select>
              </div>

              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-3 overflow-hidden">
                <p className="text-xs font-semibold text-stone-500">Agregar prendas a la factura:</p>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    value={selProductoId}
                    onChange={(e) => {
                      setSelProductoId(e.target.value);
                      const p = productos.find((item) => item.id === e.target.value);
                      setSelPrecio(p ? String(p.precio_venta) : '');
                    }}
                    className="w-full min-w-0 sm:col-span-6 px-3 py-2 border rounded-lg text-sm bg-white truncate"
                  >
                    <option value="">Selecciona prenda...</option>
                    {productos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.codigo ? `[${p.codigo}] ` : ''}{p.nombre} (Stock: {p.stock})
                      </option>
                    ))}
                  </select>

                  <input
                    type="number"
                    min="1"
                    placeholder="Cant."
                    value={selCantidad}
                    onChange={(e) => setSelCantidad(e.target.value)}
                    className="w-full min-w-0 sm:col-span-2 px-3 py-2 border rounded-lg text-sm bg-white"
                  />

                  <div className="relative w-full min-w-0 sm:col-span-4">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-stone-500">
                      C$
                    </span>
                    <input
                      type="text"
                      readOnly
                      value={selPrecio ? Number(selPrecio).toFixed(2) : '0.00'}
                      className="w-full min-w-0 pl-9 pr-3 py-2 border rounded-lg text-sm bg-stone-100 text-stone-700 font-medium cursor-not-allowed"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={agregarItemFactura}
                  className="px-4 py-2 bg-stone-900 text-white rounded-lg text-xs font-medium flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Agregar prenda
                </button>

                {itemsFactura.length > 0 && (
                  <div className="divide-y bg-white rounded-lg border mt-2">
                    {itemsFactura.map((i) => (
                      <div key={i.uid} className="p-2.5 flex items-center justify-between gap-2 text-sm">
                        <div className="min-w-0 text-left">
                          <p className="font-medium truncate">{i.producto_nombre}</p>
                          <p className="text-xs text-stone-500">
                            {i.cantidad} × C$ {i.precio_unitario.toFixed(2)} = <b>C$ {(i.cantidad * i.precio_unitario).toFixed(2)}</b>
                          </p>
                        </div>
                        <button type="button" onClick={() => quitarItemFactura(i.uid)} className="text-red-500 p-1 shrink-0">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
                <p className="text-xs font-semibold text-stone-500">Descuento (opcional):</p>
                <div className="flex gap-2">
                  <select
                    value={descuentoTipo}
                    onChange={(e) => setDescuentoTipo(e.target.value)}
                    className="px-3 py-2 border rounded-lg text-sm bg-white shrink-0"
                  >
                    <option value="monto">Monto (C$)</option>
                    <option value="porcentaje">Porcentaje (%)</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder={descuentoTipo === 'porcentaje' ? 'Ej. 10' : 'Ej. 50'}
                    value={descuentoValor}
                    onChange={(e) => setDescuentoValor(e.target.value)}
                    className="w-full min-w-0 px-3 py-2 border rounded-lg text-sm bg-white"
                  />
                </div>

                {itemsFactura.length > 0 && (
                  <div className="pt-2 border-t text-sm space-y-1">
                    <div className="flex justify-between text-stone-600">
                      <span>Subtotal:</span>
                      <span>C$ {subtotalFactura.toFixed(2)}</span>
                    </div>
                    {descuentoAplicado > 0 && (
                      <div className="flex justify-between text-rose-600">
                        <span>Descuento:</span>
                        <span>- C$ {descuentoAplicado.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-base">
                      <span>Total:</span>
                      <span className="text-emerald-600">C$ {totalFacturaActual.toFixed(2)}</span>
                    </div>
                  </div>
                )}
              </div>

              <input
                type="text"
                placeholder="Notas o forma de pago (ej. Transferencia, Efectivo)"
                value={ventaNotas}
                onChange={(e) => setVentaNotas(e.target.value)}
                className="w-full min-w-0 px-3 py-2 border rounded-lg text-sm"
              />

              <button
                type="submit"
                disabled={itemsFactura.length === 0}
                className="w-full sm:w-auto px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
              >
                Generar factura y descontar stock
              </button>
            </form>

            <div className="bg-white rounded-2xl border border-stone-200 divide-y">
              {facturas.length === 0 ? (
                <p className="p-4 text-sm text-stone-500">Aún no hay facturas registradas.</p>
              ) : (
                facturas.map((f) => (
                  <div key={f.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div className="min-w-0 text-left">
                      <p className="font-semibold truncate">
                        Factura #{String(f.numero).padStart(4, '0')} · {f.clientes?.nombre || 'Contado'}
                      </p>
                      <p className="text-xs text-stone-500">
                        {new Date(f.creado_en).toLocaleDateString()} · {f.ventas?.length || 0} prenda(s) · Total: <b>C$ {Number(f.total).toFixed(2)}</b>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => setFacturaVista(f)}
                        className="px-2.5 py-1 text-xs border rounded-lg flex items-center gap-1 hover:bg-stone-50"
                      >
                        <Printer className="w-3.5 h-3.5" /> Ver factura
                      </button>
                      <select
                        value={f.estado}
                        onChange={(e) => cambiarEstadoFactura(f.id, e.target.value)}
                        className="text-xs border rounded-lg px-2 py-1 bg-white"
                      >
                        <option value="pagado">Pagado</option>
                        <option value="pendiente">Pendiente</option>
                        <option value="cancelado">Cancelado</option>
                      </select>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ---- REPORTES ---- */}
        {seccion === 'reportes' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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

      {/* Modal de Factura Imprimible / PDF */}
      {facturaVista && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 print:shadow-none print:rounded-none print:max-w-full">
            <div className="flex items-start justify-between border-b pb-3">
              <div className="flex items-center gap-2.5">
                <img src="/logo.png" alt="Lumé Boutique" className="h-10 w-auto object-contain" />
                <div>
                  <h2 className="font-bold text-lg leading-tight">Lumé Boutique</h2>
                  <p className="text-xs text-stone-500">WhatsApp: +505 8278 8092</p>
                </div>
              </div>
              <div className="text-right text-xs">
                <p className="font-bold text-sm">Factura #{String(facturaVista.numero).padStart(4, '0')}</p>
                <p className="text-stone-500">{new Date(facturaVista.creado_en).toLocaleDateString()}</p>
              </div>
            </div>

            <div className="text-xs space-y-0.5 text-left">
              <p><b>Cliente:</b> {facturaVista.clientes?.nombre || 'Cliente contado'}</p>
              {facturaVista.clientes?.telefono && <p><b>Tel:</b> {facturaVista.clientes.telefono}</p>}
              {facturaVista.clientes?.direccion && <p><b>Dirección:</b> {facturaVista.clientes.direccion}</p>}
              <p><b>Estado:</b> <span className="capitalize">{facturaVista.estado}</span></p>
              {facturaVista.notas && <p><b>Notas:</b> {facturaVista.notas}</p>}
            </div>

            <table className="w-full text-xs border-t border-b">
              <thead>
                <tr className="text-left text-stone-500 border-b">
                  <th className="py-1.5">Prenda</th>
                  <th className="py-1.5 text-center">Cant</th>
                  <th className="py-1.5 text-right">Precio</th>
                  <th className="py-1.5 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(facturaVista.ventas || []).map((v, idx) => (
                  <tr key={v.id || idx}>
                    <td className="py-1.5 pr-2 text-left">{v.producto_nombre}</td>
                    <td className="py-1.5 text-center">{v.cantidad}</td>
                    <td className="py-1.5 text-right">C$ {Number(v.precio_unitario).toFixed(2)}</td>
                    <td className="py-1.5 text-right font-medium">
                      C$ {(Number(v.cantidad) * Number(v.precio_unitario)).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {Number(facturaVista.descuento) > 0 && (
              <div className="text-xs space-y-1 border-b pb-2">
                <div className="flex justify-between text-stone-500">
                  <span>Subtotal:</span>
                  <span>C$ {Number(facturaVista.subtotal || (Number(facturaVista.total) + Number(facturaVista.descuento))).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-rose-600">
                  <span>Descuento:</span>
                  <span>- C$ {Number(facturaVista.descuento).toFixed(2)}</span>
                </div>
              </div>
            )}

            <div className="flex justify-between font-bold text-base">
              <span>TOTAL:</span>
              <span>C$ {Number(facturaVista.total).toFixed(2)}</span>
            </div>

            <p className="text-center text-[11px] text-stone-400 pt-2">¡Gracias por su compra en Lumé Boutique!</p>

            <div className="flex gap-2 pt-2 print:hidden">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 bg-stone-900 text-white rounded-xl text-sm font-medium flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4" /> Imprimir / Guardar PDF
              </button>
              <button
                onClick={() => setFacturaVista(null)}
                className="px-4 py-2.5 border rounded-xl text-sm"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
