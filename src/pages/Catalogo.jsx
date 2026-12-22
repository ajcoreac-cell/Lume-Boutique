import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import {
  Search, Play, X, ChevronLeft, ChevronRight, ArrowLeft,
  ShoppingCart, Plus, Minus, Trash2, Lock, CheckCircle2, ClipboardList
} from 'lucide-react';

const STORE_NAME = 'Lumé Boutique';

const DEPARTAMENTOS = [
  'Managua', 'León', 'Chinandega', 'Masaya', 'Granada', 'Carazo', 'Rivas',
  'Chontales', 'Boaco', 'Matagalpa', 'Jinotega', 'Estelí', 'Madriz',
  'Nueva Segovia', 'Río San Juan', 'RACCN', 'RACCS'
];

// Obtiene el stock disponible de una combinación (talla, color)
function obtenerStockDisponible(prod, talla = '', color = '') {
  const vars = Array.isArray(prod?.variantes) ? prod.variantes : [];
  if (vars.length > 0) {
    const match = vars.find(
      (v) =>
        (v.talla || '').toLowerCase() === (talla || '').toLowerCase() &&
        (v.color || '').toLowerCase() === (color || '').toLowerCase()
    );
    return match ? Number(match.stock) || 0 : 0;
  }
  return Number(prod?.stock) || 0;
}

export default function Catalogo() {
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [vistaCategoria, setVistaCategoria] = useState('inicio');
  const [busqueda, setBusqueda] = useState('');
  const [ordenCatalogo, setOrdenCatalogo] = useState('destacados');
  const [cargando, setCargando] = useState(true);

  const [productoModal, setProductoModal] = useState(null);
  const [mediaIndex, setMediaIndex] = useState(0);
  const [tallaSel, setTallaSel] = useState('');
  const [colorSel, setColorSel] = useState('');
  const [errorSeleccion, setErrorSeleccion] = useState('');

  // Aviso flotante (toast) para no abrir el carrito al agregar
  const [aviso, setAviso] = useState(null);

  // Carrito estilo 2 pasos (sin WhatsApp, crea Orden en Admin)
  const [carrito, setCarrito] = useState([]);
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const [pasoCarrito, setPasoCarrito] = useState(1); // 1 = revisar | 2 = datos | 3 = confirmado
  const [retiroActivo, setRetiroActivo] = useState(true);
  const [precioEnvioLocal, setPrecioEnvioLocal] = useState(0);
  const [precioEncomienda, setPrecioEncomienda] = useState(0);
  const [ordNombre, setOrdNombre] = useState('');
  const [ordTelefono, setOrdTelefono] = useState('');
  const [ordEntrega, setOrdEntrega] = useState('retiro');
  const [ordDepto, setOrdDepto] = useState('');
  const [ordDireccion, setOrdDireccion] = useState('');
  const [ordObs, setOrdObs] = useState('');
  const [enviandoOrden, setEnviandoOrden] = useState(false);
  const [errorOrden, setErrorOrden] = useState('');
  const [ordenConfirmadaNum, setOrdenConfirmadaNum] = useState(null);

  // Banner de artículos destacados
  const [bannerIndex, setBannerIndex] = useState(0);
  const destacados = productos.filter((p) => p.destacado);

  useEffect(() => {
    cargarDatos();
  }, []);

  useEffect(() => {
    if (destacados.length <= 1) return;
    const timer = setInterval(() => {
      setBannerIndex((i) => (i + 1) % destacados.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [destacados.length]);

  function mostrarAviso(texto, tipo = 'ok') {
    setAviso({ texto, tipo });
    setTimeout(() => setAviso(null), 2600);
  }

  async function cargarDatos() {
    setCargando(true);
    const [{ data: cats }, { data: prods, error: errProds }, { data: conf }] = await Promise.all([
      supabase.from('categorias').select('*').order('nombre', { ascending: true }),
      supabase
        .from('productos')
        .select('*, categorias(nombre), producto_media(*)')
        .eq('activo', true)
        .gt('stock', 0)
        .order('destacado', { ascending: false })
        .order('nombre', { ascending: true }),
      supabase.from('configuracion').select('*').eq('id', 1).maybeSingle(),
    ]);

    if (errProds) {
      alert('Error cargando productos: ' + errProds.message);
    }
    if (cats) setCategorias(cats);
    if (prods) {
      const ordenados = prods.map((p) => ({
        ...p,
        producto_media: (p.producto_media || []).sort((a, b) => a.orden - b.orden),
      }));
      setProductos(ordenados);
    }
    if (conf) {
      const habilitado = Boolean(conf.retiro_tienda_activo);
      setRetiroActivo(habilitado);
      setPrecioEnvioLocal(Number(conf.precio_envio_local || 0));
      setPrecioEncomienda(Number(conf.precio_encomienda || 0));
      if (!habilitado) setOrdEntrega('envio_local');
    }
    setCargando(false);
  }

  function abrirModal(prod) {
    setProductoModal(prod);
    setMediaIndex(0);
    setErrorSeleccion('');

    const vars = Array.isArray(prod.variantes) ? prod.variantes : [];
    if (vars.length > 0) {
      const tallasUnicas = [...new Set(vars.map((v) => v.talla).filter(Boolean))];
      setTallaSel(tallasUnicas.length === 1 ? tallasUnicas[0] : '');
      if (tallasUnicas.length === 1) {
        const coloresDisp = vars
          .filter((v) => v.talla === tallasUnicas[0] && Number(v.stock) > 0)
          .map((v) => v.color)
          .filter(Boolean);
        setColorSel(coloresDisp.length === 1 ? coloresDisp[0] : '');
      } else {
        setColorSel('');
      }
    } else {
      setTallaSel(prod.tallas?.length === 1 ? prod.tallas[0] : '');
      setColorSel(prod.colores?.length === 1 ? prod.colores[0] : '');
    }
  }

  function abrirCarrito() {
    if (pasoCarrito === 3) setPasoCarrito(1);
    setErrorOrden('');
    setCarritoAbierto(true);
  }

  function agregarAlCarrito(prod, talla = '', color = '') {
    const vars = Array.isArray(prod.variantes) ? prod.variantes : [];
    const usaVariantes = vars.length > 0;

    if (usaVariantes) {
      const tallasUnicas = [...new Set(vars.map((v) => v.talla).filter(Boolean))];
      if (tallasUnicas.length > 0 && !talla) {
        setErrorSeleccion('Selecciona una talla primero.');
        return;
      }
      const coloresDeTalla = vars
        .filter((v) => (v.talla || '') === (talla || ''))
        .map((v) => v.color)
        .filter(Boolean);
      if (coloresDeTalla.length > 0 && !color) {
        setErrorSeleccion('Selecciona un color disponible para esa talla.');
        return;
      }
    } else {
      if (prod.tallas?.length > 1 && !talla) {
        setErrorSeleccion('Selecciona una talla antes de agregar.');
        return;
      }
      if (prod.colores?.length > 1 && !color) {
        setErrorSeleccion('Selecciona un color antes de agregar.');
        return;
      }
    }

    const stockMax = obtenerStockDisponible(prod, talla, color);
    if (stockMax <= 0) {
      mostrarAviso('Sin stock disponible para esa opción.', 'error');
      setErrorSeleccion('Sin stock disponible para esa opción.');
      return;
    }

    const clave = `${prod.id}|${talla || ''}|${color || ''}`;
    const enCarrito = carrito.find((i) => i.clave === clave)?.cantidad || 0;
    if (enCarrito >= stockMax) {
      mostrarAviso(`Solo hay ${stockMax} disponible(s).`, 'error');
      setErrorSeleccion(`Ya tienes el máximo disponible (${stockMax}) en tu pedido.`);
      return;
    }

    setCarrito((prev) => {
      const existe = prev.find((i) => i.clave === clave);
      if (existe) {
        return prev.map((i) =>
          i.clave === clave ? { ...i, cantidad: i.cantidad + 1, maxStock: stockMax } : i
        );
      }
      return [
        ...prev,
        {
          clave,
          id: prod.id,
          codigo: prod.codigo || '',
          nombre: prod.nombre,
          precio: Number(prod.precio_venta),
          talla: talla || '',
          color: color || '',
          cantidad: 1,
          maxStock: stockMax,
          imagen: prod.producto_media?.[0]?.tipo === 'imagen' ? prod.producto_media[0].url : null,
        },
      ];
    });

    // Cerrar modal de producto y seguir navegando (NO abre el carrito)
    setProductoModal(null);
    setErrorSeleccion('');
    mostrarAviso(`"${prod.nombre}" agregado a tu pedido.`);
  }

  function cambiarCantidadCarrito(clave, delta) {
    setCarrito((prev) =>
      prev
        .map((i) => {
          if (i.clave !== clave) return i;
          const nueva = i.cantidad + delta;
          if (delta > 0 && nueva > (i.maxStock ?? Infinity)) {
            mostrarAviso(`Solo hay ${i.maxStock} disponible(s) de "${i.nombre}".`, 'error');
            return i;
          }
          return { ...i, cantidad: nueva };
        })
        .filter((i) => i.cantidad > 0)
    );
  }

  function eliminarDelCarrito(clave) {
    setCarrito((prev) => prev.filter((i) => i.clave !== clave));
  }

  const totalItemsCarrito = carrito.reduce((s, i) => s + i.cantidad, 0);
  const totalCarrito = carrito.reduce((s, i) => s + i.precio * i.cantidad, 0);
  const costoEnvio =
    ordEntrega === 'envio_local' ? precioEnvioLocal :
    ordEntrega === 'encomienda' ? precioEncomienda : 0;
  const totalConEnvio = totalCarrito + costoEnvio;

  async function enviarOrden(e) {
    e.preventDefault();
    setErrorOrden('');

    if (!ordNombre.trim() || !ordTelefono.trim()) {
      setErrorOrden('Por favor completa tu nombre y número de teléfono.');
      return;
    }
    if (ordEntrega === 'encomienda' && !ordDepto) {
      setErrorOrden('Selecciona tu departamento para el envío.');
      return;
    }

    setEnviandoOrden(true);
    const itemsLimpios = carrito.map((i) => ({
      id: i.id,
      codigo: i.codigo,
      nombre: i.nombre,
      talla: i.talla,
      color: i.color,
      cantidad: i.cantidad,
      precio: i.precio,
    }));

    const { data, error } = await supabase
      .from('ordenes')
      .insert([{
        cliente_nombre: ordNombre.trim(),
        cliente_telefono: ordTelefono.trim(),
        tipo_entrega: ordEntrega,
        departamento: ordEntrega === 'encomienda' ? ordDepto : null,
        direccion: ordEntrega !== 'retiro' ? ordDireccion.trim() || null : null,
        observaciones: ordObs.trim() || null,
        items: itemsLimpios,
        total: totalConEnvio,
        estado: 'pendiente',
      }])
      .select('numero')
      .single();

    setEnviandoOrden(false);

    if (error) {
      setErrorOrden('No se pudo registrar tu pedido: ' + error.message);
      return;
    }

    setOrdenConfirmadaNum(data?.numero || null);
    setCarrito([]);
    setOrdNombre('');
    setOrdTelefono('');
    setOrdDepto('');
    setOrdDireccion('');
    setOrdObs('');
    setOrdEntrega(retiroActivo ? 'retiro' : 'envio_local');
    setPasoCarrito(3);
  }

  function ordenarLista(lista) {
    return [...lista].sort((a, b) => {
      switch (ordenCatalogo) {
        case 'az':
          return (a.nombre || '').localeCompare(b.nombre || '');
        case 'za':
          return (b.nombre || '').localeCompare(a.nombre || '');
        case 'recientes':
          return new Date(b.creado_en) - new Date(a.creado_en);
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
  }

  const hayBusqueda = busqueda.trim().length > 0;
  const q = busqueda.trim().toLowerCase();

  const filtrados = ordenarLista(
    productos.filter((p) => {
      const coincideCat =
        vistaCategoria === 'inicio' ||
        vistaCategoria === 'todas' ||
        p.categoria_id === vistaCategoria;
      const coincideBusq =
        !q ||
        (p.nombre || '').toLowerCase().includes(q) ||
        (p.codigo || '').toLowerCase().includes(q);
      return coincideCat && coincideBusq;
    })
  );

  const categoriaActualObj = categorias.find((c) => c.id === vistaCategoria);

  function renderTarjeta(prod) {
    const portada = prod.producto_media?.[0];
    const tieneVideo = prod.producto_media?.some((m) => m.tipo === 'video');
    const vars = Array.isArray(prod.variantes) ? prod.variantes : [];
    const tieneOpciones =
      vars.length > 0 || prod.tallas?.length > 1 || prod.colores?.length > 1;
    const stockTotal =
      vars.length > 0
        ? vars.reduce((s, v) => s + (Number(v.stock) || 0), 0)
        : Number(prod.stock) || 0;

    return (
      <div
        key={prod.id}
        onClick={() => abrirModal(prod)}
        className="bg-white rounded-2xl overflow-hidden shadow-sm border border-stone-200/70 cursor-pointer group hover:shadow-md transition"
      >
        <div className="relative aspect-[3/4] bg-stone-100 overflow-hidden">
          {portada ? (
            portada.tipo === 'video' ? (
              <video
                src={portada.url}
                muted
                loop
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src={portada.url}
                alt={prod.nombre}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
              />
            )
          ) : (
            <div className="w-full h-full flex items-center justify-center text-stone-400 text-xs">
              Sin foto
            </div>
          )}

          {tieneVideo && (
            <span className="absolute top-2 right-2 bg-black/60 text-white p-1.5 rounded-full">
              <Play className="w-3.5 h-3.5 fill-white" />
            </span>
          )}

          {stockTotal <= 0 && (
            <span className="absolute top-2 left-2 bg-stone-900/80 text-white text-xs px-2.5 py-1 rounded-full">
              Agotado
            </span>
          )}
        </div>

        <div className="p-3 text-left">
          <p className="text-[11px] text-stone-400 truncate">
            {prod.categorias?.nombre || 'General'}
            {prod.codigo ? ` · ${prod.codigo}` : ''}
          </p>
          <h2 className="font-semibold text-sm line-clamp-2 leading-snug mt-0.5 min-h-[2.5rem]">
            {prod.nombre}
          </h2>
          <div className="flex items-center justify-between mt-2">
            <span className="font-bold text-rose-600">
              C$ {Number(prod.precio_venta).toFixed(0)}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (stockTotal <= 0) {
                  mostrarAviso('Producto agotado.', 'error');
                  return;
                }
                if (tieneOpciones) {
                  abrirModal(prod);
                } else {
                  agregarAlCarrito(prod, prod.tallas?.[0], prod.colores?.[0]);
                }
              }}
              className="p-2 bg-stone-900 text-white rounded-full hover:bg-stone-700 transition disabled:opacity-40"
              title={tieneOpciones ? 'Elegir talla y color' : 'Agregar al pedido'}
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      {/* Aviso flotante (toast) */}
      {aviso && (
        <div
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-full shadow-lg text-xs font-semibold text-white whitespace-nowrap transition ${
            aviso.tipo === 'error' ? 'bg-red-600' : 'bg-stone-900'
          }`}
        >
          {aviso.texto}
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
          <button
            onClick={() => { setVistaCategoria('inicio'); setBusqueda(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            <img
              src="/logo.png"
              alt={STORE_NAME}
              className="h-9 w-auto object-contain rounded-lg shrink-0"
            />
            <h1 className="text-lg sm:text-xl font-bold tracking-tight truncate">{STORE_NAME}</h1>
          </button>

          <button
            onClick={abrirCarrito}
            className="relative px-3.5 py-2 rounded-full bg-amber-400 text-stone-900 hover:bg-amber-300 font-semibold text-sm flex items-center gap-2 transition shrink-0 shadow-sm"
            title="Ver mi pedido"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Mi pedido ({totalItemsCarrito})</span>
          </button>
        </div>

        <div className="max-w-6xl mx-auto px-4 pb-3 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 sm:max-w-xs min-w-0">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar prenda o código..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm bg-stone-100 rounded-full focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            {(vistaCategoria !== 'inicio' || hayBusqueda) && (
              <select
                value={ordenCatalogo}
                onChange={(e) => setOrdenCatalogo(e.target.value)}
                className="px-3 py-2 text-sm bg-stone-100 rounded-full focus:outline-none focus:ring-2 focus:ring-rose-500 shrink-0"
              >
                <option value="destacados">Destacados (A–Z)</option>
                <option value="az">Nombre (A–Z)</option>
                <option value="za">Nombre (Z–A)</option>
                <option value="recientes">Más recientes</option>
                <option value="precio_asc">Precio: menor a mayor</option>
                <option value="precio_desc">Precio: mayor a menor</option>
              </select>
            )}
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setVistaCategoria('inicio')}
              className={`px-4 py-1.5 rounded-full text-sm whitespace-nowrap transition ${
                vistaCategoria === 'inicio'
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              Inicio
            </button>
            <button
              onClick={() => setVistaCategoria('todas')}
              className={`px-4 py-1.5 rounded-full text-sm whitespace-nowrap transition ${
                vistaCategoria === 'todas'
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              Todo el catálogo
            </button>
            {categorias.map((c) => (
              <button
                key={c.id}
                onClick={() => { setVistaCategoria(c.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                className={`px-4 py-1.5 rounded-full text-sm whitespace-nowrap transition ${
                  vistaCategoria === c.id
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {c.nombre}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="max-w-6xl mx-auto px-4 py-6">
        {vistaCategoria === 'inicio' && !hayBusqueda && destacados.length > 0 && (() => {
          const item = destacados[bannerIndex % destacados.length];
          const portada = item.producto_media?.[0];
          return (
            <div
              onClick={() => abrirModal(item)}
              className="relative mb-8 rounded-2xl overflow-hidden bg-stone-900 text-white shadow-md cursor-pointer h-48 sm:h-64 flex items-center"
            >
              {portada && (
                portada.tipo === 'video' ? (
                  <video
                    src={portada.url}
                    muted
                    loop
                    autoPlay
                    playsInline
                    className="absolute inset-0 w-full h-full object-cover opacity-55"
                  />
                ) : (
                  <img
                    src={portada.url}
                    alt={item.nombre}
                    className="absolute inset-0 w-full h-full object-cover opacity-55"
                  />
                )
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent" />

              <div className="relative z-10 p-5 sm:p-8 max-w-md space-y-1.5 text-left">
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-600 text-white shadow">
                  ★ Destacado
                </span>
                <h2 className="text-xl sm:text-3xl font-bold leading-tight line-clamp-2 text-white drop-shadow-md">
                  {item.nombre}
                </h2>
                <p className="text-lg sm:text-xl font-bold text-amber-300 drop-shadow-md">
                  C$ {Number(item.precio_venta).toFixed(2)}
                </p>
                <span className="inline-block mt-1 text-xs font-semibold underline text-white drop-shadow">
                  Ver prenda →
                </span>
              </div>

              {destacados.length > 1 && (
                <>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setBannerIndex((i) => (i === 0 ? destacados.length - 1 : i - 1));
                    }}
                    className="absolute left-2 top-1/2 -translate-y-1/2 z-10 bg-black/40 hover:bg-black/60 p-1.5 rounded-full text-white"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setBannerIndex((i) => (i + 1) % destacados.length);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 z-10 bg-black/40 hover:bg-black/60 p-1.5 rounded-full text-white"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 flex gap-1.5">
                    {destacados.map((_, idx) => (
                      <button
                        key={idx}
                        onClick={(e) => {
                          e.stopPropagation();
                          setBannerIndex(idx);
                        }}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === bannerIndex % destacados.length ? 'w-5 bg-white' : 'w-1.5 bg-white/50'
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })()}

        {cargando ? (
          <div className="text-center py-20 text-stone-500">Cargando catálogo...</div>
        ) : vistaCategoria === 'inicio' && !hayBusqueda ? (
          <div className="space-y-10">
            {categorias.map((cat) => {
              const itemsCat = ordenarLista(
                productos.filter((p) => p.categoria_id === cat.id && p.en_inicio)
              );
              if (itemsCat.length === 0) return null;
              const preview = itemsCat.slice(0, 4);

              return (
                <section key={cat.id} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg sm:text-xl font-bold">{cat.nombre}</h2>
                    {itemsCat.length > 4 && (
                      <button
                        onClick={() => { setVistaCategoria(cat.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                        className="text-sm font-semibold text-rose-600 hover:underline flex items-center gap-1"
                      >
                        Ver todos ({itemsCat.length}) →
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {preview.map(renderTarjeta)}
                  </div>
                </section>
              );
            })}

            {(() => {
              const sinCat = ordenarLista(productos.filter((p) => !p.categoria_id));
              if (sinCat.length === 0) return null;
              return (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg sm:text-xl font-bold">Otros artículos</h2>
                    {sinCat.length > 4 && (
                      <button
                        onClick={() => { setVistaCategoria('todas'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                        className="text-sm font-semibold text-rose-600 hover:underline"
                      >
                        Ver todos →
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {sinCat.slice(0, 4).map(renderTarjeta)}
                  </div>
                </section>
              );
            })()}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <button
                onClick={() => { setVistaCategoria('inicio'); setBusqueda(''); }}
                className="text-sm font-medium text-stone-600 hover:text-stone-900 flex items-center gap-1"
              >
                <ArrowLeft className="w-4 h-4" /> Volver al inicio
              </button>
              <span className="text-xs text-stone-500">
                {hayBusqueda
                  ? `${filtrados.length} resultado(s)`
                  : `${categoriaActualObj?.nombre || 'Todo el catálogo'} (${filtrados.length})`}
              </span>
            </div>

            {filtrados.length === 0 ? (
              <div className="text-center py-20 text-stone-500">No se encontraron prendas.</div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filtrados.map(renderTarjeta)}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="max-w-6xl mx-auto px-4 py-8 mt-8 border-t border-stone-200 flex items-center justify-between text-xs text-stone-400">
        <span>© {new Date().getFullYear()} {STORE_NAME}</span>
        <Link to="/admin" className="flex items-center gap-1 hover:text-stone-700 transition">
          <Lock className="w-3.5 h-3.5" />
          Admin
        </Link>
      </footer>

      {/* Modal de detalle del producto (Talla -> Color dependiente) */}
      {productoModal && (() => {
        const vars = Array.isArray(productoModal.variantes) ? productoModal.variantes : [];
        const usaVariantes = vars.length > 0;
        const tallasLista = usaVariantes
          ? [...new Set(vars.map((v) => v.talla).filter(Boolean))]
          : (productoModal.tallas || []);

        const coloresDisponibles = usaVariantes
          ? vars.filter((v) => (v.talla || '') === (tallaSel || '') && Number(v.stock) > 0)
          : (productoModal.colores || []).map((c) => ({ color: c, stock: productoModal.stock }));

        const stockActual = obtenerStockDisponible(productoModal, tallaSel, colorSel);

        return (
          <div
            className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
            onClick={() => setProductoModal(null)}
          >
            <div
              className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden grid md:grid-cols-2 max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative bg-black flex items-center justify-center min-h-[260px]">
                {productoModal.producto_media?.length > 0 ? (
                  <>
                    {productoModal.producto_media[mediaIndex].tipo === 'video' ? (
                      <video
                        src={productoModal.producto_media[mediaIndex].url}
                        controls
                        autoPlay
                        loop
                        playsInline
                        className="w-full h-full max-h-[420px] object-contain"
                      />
                    ) : (
                      <img
                        src={productoModal.producto_media[mediaIndex].url}
                        alt={productoModal.nombre}
                        className="w-full h-full max-h-[420px] object-contain"
                      />
                    )}
                    {productoModal.producto_media.length > 1 && (
                      <>
                        <button
                          onClick={() =>
                            setMediaIndex((i) => (i === 0 ? productoModal.producto_media.length - 1 : i - 1))
                          }
                          className="absolute left-2 bg-white/80 p-1.5 rounded-full"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() =>
                            setMediaIndex((i) => (i === productoModal.producto_media.length - 1 ? 0 : i + 1))
                          }
                          className="absolute right-2 bg-white/80 p-1.5 rounded-full"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  <span className="text-white/50 text-sm">Sin multimedia</span>
                )}
              </div>

              <div className="p-5 flex flex-col justify-between overflow-y-auto text-left">
                <div>
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-xs text-stone-400">
                        {productoModal.categorias?.nombre || 'General'}
                        {productoModal.codigo ? ` · Cód: ${productoModal.codigo}` : ''}
                      </p>
                      <h2 className="text-xl font-bold mt-0.5">{productoModal.nombre}</h2>
                    </div>
                    <button onClick={() => setProductoModal(null)} className="p-1 rounded-full hover:bg-stone-100">
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <p className="text-2xl font-bold text-rose-600 mt-3">
                    C$ {Number(productoModal.precio_venta).toFixed(2)}
                  </p>

                  {productoModal.descripcion && (
                    <p className="text-sm text-stone-600 mt-3">{productoModal.descripcion}</p>
                  )}

                  {/* Paso 1: Elegir talla */}
                  {tallasLista.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs font-semibold text-stone-500 mb-1.5">
                        Talla {tallasLista.length > 1 ? '(elige una):' : ':'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {tallasLista.map((t) => {
                          const tieneStockTalla = usaVariantes
                            ? vars.some((v) => v.talla === t && Number(v.stock) > 0)
                            : true;
                          return (
                            <button
                              key={t}
                              type="button"
                              disabled={!tieneStockTalla}
                              onClick={() => {
                                setTallaSel(t);
                                setColorSel('');
                                setErrorSeleccion('');
                              }}
                              className={`px-3 py-1 rounded-lg text-sm border transition ${
                                !tieneStockTalla
                                  ? 'border-stone-200 text-stone-300 line-through cursor-not-allowed'
                                  : tallaSel === t
                                    ? 'bg-stone-900 text-white border-stone-900'
                                    : 'border-stone-300 hover:border-stone-500'
                              }`}
                            >
                              {t}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Paso 2: Colores habilitados según la talla */}
                  {(usaVariantes ? tallasLista.length === 0 || tallaSel : productoModal.colores?.length > 0) &&
                    coloresDisponibles.length > 0 && (
                      <div className="mt-4">
                        <p className="text-xs font-semibold text-stone-500 mb-1.5">Color:</p>
                        <div className="flex flex-wrap gap-2">
                          {coloresDisponibles.map((item) => {
                            const c = item.color;
                            if (!c) return null;
                            return (
                              <button
                                key={c}
                                type="button"
                                onClick={() => {
                                  setColorSel(c);
                                  setErrorSeleccion('');
                                }}
                                className={`px-3 py-1 rounded-lg text-sm border transition ${
                                  colorSel === c
                                    ? 'bg-stone-900 text-white border-stone-900'
                                    : 'border-stone-300 hover:border-stone-500'
                                }`}
                              >
                                {c} {usaVariantes ? `(${item.stock})` : ''}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  {usaVariantes && tallaSel && coloresDisponibles.length === 0 && (
                    <p className="text-xs text-red-600 mt-3">
                      No hay colores disponibles para la talla {tallaSel}.
                    </p>
                  )}

                  {!usaVariantes && (
                    <p className="text-xs text-stone-500 mt-3">
                      Disponibles: <b>{productoModal.stock}</b>
                    </p>
                  )}

                  {usaVariantes && tallaSel && colorSel && (
                    <p className="text-xs text-stone-500 mt-3">
                      Disponibles: <b>{stockActual}</b>
                    </p>
                  )}

                  {errorSeleccion && (
                    <p className="text-xs text-red-600 mt-2">{errorSeleccion}</p>
                  )}
                </div>

                <button
                  onClick={() => agregarAlCarrito(productoModal, tallaSel, colorSel)}
                  disabled={usaVariantes && tallaSel && colorSel && stockActual <= 0}
                  className="w-full mt-6 py-3 bg-stone-900 hover:bg-stone-800 disabled:opacity-40 text-white font-semibold rounded-xl flex items-center justify-center gap-2 transition"
                >
                  <ShoppingCart className="w-5 h-5" />
                  Agregar al pedido
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal / Panel del Carrito en 2 pasos */}
      {carritoAbierto && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl w-full max-w-md max-h-[92vh] shadow-2xl flex flex-col overflow-hidden text-left">
            <div className="px-4 py-3 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <div className="flex items-center gap-2">
                {pasoCarrito === 2 && (
                  <button onClick={() => setPasoCarrito(1)} className="p-1 rounded-full hover:bg-stone-200">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <h2 className="font-bold text-base flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-rose-600" />
                  {pasoCarrito === 1 && `Mi pedido (${totalItemsCarrito})`}
                  {pasoCarrito === 2 && 'Datos para tu pedido'}
                  {pasoCarrito === 3 && '¡Pedido recibido!'}
                </h2>
              </div>
              <button onClick={() => setCarritoAbierto(false)} className="p-1 rounded-full hover:bg-stone-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            {pasoCarrito === 1 && (
              <>
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {carrito.length === 0 ? (
                    <p className="text-center text-sm text-stone-400 py-10">Tu pedido está vacío.</p>
                  ) : (
                    carrito.map((item) => (
                      <div key={item.clave} className="flex gap-3 p-2.5 rounded-xl border border-stone-200">
                        {item.imagen && (
                          <img src={item.imagen} alt="" className="w-14 h-16 object-cover rounded-lg shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm truncate">{item.nombre}</p>
                          <p className="text-[11px] text-stone-500">
                            {[
                              item.codigo && `Cód: ${item.codigo}`,
                              item.talla && `Talla: ${item.talla}`,
                              item.color && `Color: ${item.color}`,
                            ].filter(Boolean).join(' · ') || 'Estándar'}
                          </p>
                          <p className="text-xs text-stone-600 mt-0.5">
                            {item.cantidad} × C$ {item.precio.toFixed(2)} = <b className="text-rose-600">C$ {(item.precio * item.cantidad).toFixed(2)}</b>
                          </p>
                          <div className="flex items-center justify-between mt-2">
                            <div className="flex items-center border rounded-lg">
                              <button onClick={() => cambiarCantidadCarrito(item.clave, -1)} className="p-1 hover:bg-stone-100">
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-2.5 text-xs font-semibold">{item.cantidad}</span>
                              <button onClick={() => cambiarCantidadCarrito(item.clave, 1)} className="p-1 hover:bg-stone-100">
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <button onClick={() => eliminarDelCarrito(item.clave)} className="p-1 text-red-500 hover:bg-red-50 rounded-lg">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-4 border-t border-stone-200 space-y-2.5 bg-stone-50">
                  <div className="flex justify-between items-center font-bold text-base">
                    <span>Total estimado:</span>
                    <span className="text-rose-600">C$ {totalCarrito.toFixed(2)}</span>
                  </div>
                  <p className="text-[11px] text-stone-500">
                    Tu pedido se enviará a nuestro equipo para confirmar disponibilidad y entrega.
                  </p>
                  <button
                    onClick={() => setPasoCarrito(2)}
                    disabled={carrito.length === 0}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold rounded-xl transition"
                  >
                    Continuar con los datos del pedido
                  </button>
                </div>
              </>
            )}

            {pasoCarrito === 2 && (
              <form onSubmit={enviarOrden} className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {errorOrden && (
                    <p className="text-xs text-red-600 bg-red-50 border border-red-200 p-2 rounded-lg">
                      {errorOrden}
                    </p>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">Nombre completo *</label>
                    <input
                      type="text"
                      placeholder="Nombre y apellido"
                      value={ordNombre}
                      onChange={(e) => setOrdNombre(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">Número telefónico *</label>
                    <input
                      type="tel"
                      placeholder="Ej. 8888 8888"
                      value={ordTelefono}
                      onChange={(e) => setOrdTelefono(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-stone-600">¿Cómo quieres recibir tu compra? *</label>
                    {[
                      ...(retiroActivo
                        ? [{ id: 'retiro', label: 'Retirar en la tienda', desc: 'Sin costo de envío (C$ 0).' }]
                        : []),
                      {
                        id: 'envio_local',
                        label: `Envío local${precioEnvioLocal > 0 ? ` (+ C$ ${precioEnvioLocal.toFixed(2)})` : ''}`,
                        desc: 'Sujeto a cobertura y programación de reparto.',
                      },
                      {
                        id: 'encomienda',
                        label: `Envío por encomienda${precioEncomienda > 0 ? ` (+ C$ ${precioEncomienda.toFixed(2)})` : ''}`,
                        desc: 'A departamentos / otros destinos.',
                      },
                    ].map((op) => (
                      <label
                        key={op.id}
                        className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
                          ordEntrega === op.id ? 'border-stone-900 bg-stone-50' : 'border-stone-200'
                        }`}
                      >
                        <input
                          type="radio"
                          name="tipo_entrega"
                          checked={ordEntrega === op.id}
                          onChange={() => setOrdEntrega(op.id)}
                          className="mt-1"
                        />
                        <div>
                          <p className="text-sm font-semibold">{op.label}</p>
                          <p className="text-[11px] text-stone-500">{op.desc}</p>
                        </div>
                      </label>
                    ))}
                  </div>

                  {ordEntrega === 'encomienda' && (
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">Departamento *</label>
                      <select
                        value={ordDepto}
                        onChange={(e) => setOrdDepto(e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
                        required
                      >
                        <option value="">Selecciona tu departamento</option>
                        {DEPARTAMENTOS.map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                  )}

                  {ordEntrega !== 'retiro' && (
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">Dirección de entrega</label>
                      <input
                        type="text"
                        placeholder="Barrio, calle, punto de referencia..."
                        value={ordDireccion}
                        onChange={(e) => setOrdDireccion(e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg text-sm"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">Observaciones (opcional)</label>
                    <textarea
                      rows="2"
                      placeholder="Colores, horario preferido u otra consulta..."
                      value={ordObs}
                      onChange={(e) => setOrdObs(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                    />
                  </div>
                </div>

                <div className="p-4 border-t border-stone-200 space-y-2 bg-stone-50">
                  {costoEnvio > 0 && (
                    <div className="flex justify-between text-xs text-stone-600">
                      <span>Subtotal + envío (C$ {costoEnvio.toFixed(2)}):</span>
                      <span>C$ {totalConEnvio.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center font-bold text-base">
                    <span>Total estimado:</span>
                    <span className="text-rose-600">C$ {totalConEnvio.toFixed(2)}</span>
                  </div>
                  <button
                    type="submit"
                    disabled={enviandoOrden}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold rounded-xl transition"
                  >
                    {enviandoOrden ? 'Enviando pedido...' : 'Confirmar pedido'}
                  </button>
                </div>
              </form>
            )}

            {pasoCarrito === 3 && (
              <div className="p-8 text-center space-y-4">
                <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto" />
                <h3 className="text-xl font-bold">¡Hemos recibido tu pedido!</h3>
                <p className="text-sm text-stone-600">
                  Pronto un agente se pondrá en contacto contigo para confirmar tu compra y coordinar la entrega.
                </p>
                {ordenConfirmadaNum && (
                  <p className="inline-block px-3 py-1 rounded-full bg-stone-100 text-xs font-semibold text-stone-700">
                    Orden #{String(ordenConfirmadaNum).padStart(4, '0')}
                  </p>
                )}
                <button
                  onClick={() => { setCarritoAbierto(false); setPasoCarrito(1); }}
                  className="w-full py-2.5 bg-stone-900 text-white rounded-xl text-sm font-semibold hover:bg-stone-800"
                >
                  Seguir viendo el catálogo
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
