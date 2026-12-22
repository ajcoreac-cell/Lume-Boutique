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

// Devuelve el precio efectivo (con descuento si aplica) y si tiene oferta
function obtenerPrecios(prod) {
  const real = Number(prod.precio_venta) || 0;
  const desc = Number(prod.precio_descuento) || 0;
  const tieneDescuento = desc > 0 && desc < real;
  return {
    precioReal: real,
    precioFinal: tieneDescuento ? desc : real,
    tieneDescuento,
  };
}

export default function Catalogo() {
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [configEnvio, setConfigEnvio] = useState({ envio_local: 0, envio_encomienda: 0 });
  // 'inicio' = solo artículos marcados con en_inicio | <id> = categoría específica
  const [vistaCategoria, setVistaCategoria] = useState('inicio');
  const [busqueda, setBusqueda] = useState('');
  const [ordenCatalogo, setOrdenCatalogo] = useState('destacados');
  const [cargando, setCargando] = useState(true);

  const [productoModal, setProductoModal] = useState(null);
  const [mediaIndex, setMediaIndex] = useState(0);
  const [tallaSel, setTallaSel] = useState('');
  const [colorSel, setColorSel] = useState('');
  const [errorTalla, setErrorTalla] = useState(false);

  // Aviso rápido al agregar sin interrumpir la navegación
  const [toast, setToast] = useState('');

  // Carrito en 2 pasos
  const [carrito, setCarrito] = useState([]);
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const [pasoCarrito, setPasoCarrito] = useState(1); // 1 = revisar | 2 = datos | 3 = confirmado
  const [ordNombre, setOrdNombre] = useState('');
  const [ordTelefono, setOrdTelefono] = useState('');
  const [ordEntrega, setOrdEntrega] = useState('retiro'); // 'envio_local' | 'encomienda' | 'retiro'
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

  async function cargarDatos() {
    setCargando(true);
    const [{ data: cats }, { data: prods, error: errProds }, { data: cfg }] = await Promise.all([
      supabase.from('categorias').select('*').order('nombre', { ascending: true }),
      supabase
        .from('productos')
        .select('*, categorias(nombre), producto_media(*)')
        .eq('activo', true)
        .order('destacado', { ascending: false })
        .order('nombre', { ascending: true }),
      supabase.from('configuracion').select('*').eq('id', 1).maybeSingle(),
    ]);

    if (errProds) {
      alert('Error cargando productos: ' + errProds.message);
    }
    if (cats) setCategorias(cats);
    if (cfg) {
      setConfigEnvio({
        envio_local: Number(cfg.envio_local) || 0,
        envio_encomienda: Number(cfg.envio_encomienda) || 0,
      });
    }
    if (prods) {
      const ordenados = prods.map((p) => ({
        ...p,
        producto_media: (p.producto_media || []).sort((a, b) => a.orden - b.orden),
      }));
      setProductos(ordenados);
    }
    setCargando(false);
  }

  function mostrarToast(texto) {
    setToast(texto);
    setTimeout(() => setToast(''), 2200);
  }

  function abrirModal(prod) {
    setProductoModal(prod);
    setMediaIndex(0);
    setTallaSel(prod.tallas?.length === 1 ? prod.tallas[0] : '');
    setColorSel(prod.colores?.length === 1 ? prod.colores[0] : '');
    setErrorTalla(false);
  }

  function abrirCarrito() {
    if (pasoCarrito === 3) setPasoCarrito(1);
    setErrorOrden('');
    setCarritoAbierto(true);
  }

  // Agrega al carrito SIN abrirlo automáticamente para que el cliente siga viendo
  function agregarAlCarrito(prod, talla, color) {
    if (prod.tallas?.length > 1 && !talla) {
      setErrorTalla(true);
      return;
    }

    const { precioReal, precioFinal, tieneDescuento } = obtenerPrecios(prod);
    const clave = `${prod.id}|${talla || ''}|${color || ''}`;

    setCarrito((prev) => {
      const existe = prev.find((i) => i.clave === clave);
      if (existe) {
        return prev.map((i) => (i.clave === clave ? { ...i, cantidad: i.cantidad + 1 } : i));
      }
      return [
        ...prev,
        {
          clave,
          id: prod.id,
          codigo: prod.codigo || '',
          nombre: prod.nombre,
          precio: precioFinal,
          precioOriginal: tieneDescuento ? precioReal : null,
          talla: talla || '',
          color: color || '',
          cantidad: 1,
          imagen: prod.producto_media?.[0]?.tipo === 'imagen' ? prod.producto_media[0].url : null,
        },
      ];
    });

    setProductoModal(null);
    mostrarToast(`✓ "${prod.nombre}" agregado a tu pedido`);
  }

  function cambiarCantidadCarrito(clave, delta) {
    setCarrito((prev) =>
      prev
        .map((i) => (i.clave === clave ? { ...i, cantidad: i.cantidad + delta } : i))
        .filter((i) => i.cantidad > 0)
    );
  }

  function eliminarDelCarrito(clave) {
    setCarrito((prev) => prev.filter((i) => i.clave !== clave));
  }

  const totalItemsCarrito = carrito.reduce((s, i) => s + i.cantidad, 0);
  const subtotalCarrito = carrito.reduce((s, i) => s + i.precio * i.cantidad, 0);
  const costoEnvioActual =
    ordEntrega === 'envio_local' ? configEnvio.envio_local :
    ordEntrega === 'encomienda' ? configEnvio.envio_encomienda : 0;
  const totalConEnvio = subtotalCarrito + costoEnvioActual;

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
        costo_envio: costoEnvioActual,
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
    setOrdEntrega('retiro');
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
          return obtenerPrecios(a).precioFinal - obtenerPrecios(b).precioFinal;
        case 'precio_desc':
          return obtenerPrecios(b).precioFinal - obtenerPrecios(a).precioFinal;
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
        hayBusqueda || vistaCategoria === 'inicio'
          ? (hayBusqueda ? true : p.en_inicio)
          : p.categoria_id === vistaCategoria;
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
    const { precioReal, precioFinal, tieneDescuento } = obtenerPrecios(prod);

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

          {tieneDescuento && prod.stock > 0 && (
            <span className="absolute top-2 left-2 bg-rose-600 text-white text-[11px] font-bold px-2 py-0.5 rounded-full shadow">
              OFERTA
            </span>
          )}

          {prod.stock <= 0 && (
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
            <div className="flex flex-col leading-tight">
              {tieneDescuento && (
                <span className="text-[11px] text-stone-400 line-through">
                  C$ {precioReal.toFixed(0)}
                </span>
              )}
              <span className="font-bold text-rose-600">
                C$ {precioFinal.toFixed(0)}
              </span>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (prod.tallas?.length > 1) {
                  abrirModal(prod);
                } else {
                  agregarAlCarrito(prod, prod.tallas?.[0], prod.colores?.[0]);
                }
              }}
              className="p-2 bg-stone-900 text-white rounded-full hover:bg-stone-700 transition"
              title={prod.tallas?.length > 1 ? 'Elegir talla' : 'Agregar al pedido'}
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
              onClick={() => { setVistaCategoria('inicio'); setBusqueda(''); }}
              className={`px-4 py-1.5 rounded-full text-sm whitespace-nowrap transition ${
                vistaCategoria === 'inicio'
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              Inicio
            </button>
            {categorias.map((c) => (
              <button
                key={c.id}
                onClick={() => { setVistaCategoria(c.id); setBusqueda(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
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
        {/* Banner de artículos destacados (solo en Inicio y sin búsqueda) */}
        {vistaCategoria === 'inicio' && !hayBusqueda && destacados.length > 0 && (() => {
          const item = destacados[bannerIndex % destacados.length];
          const portada = item.producto_media?.[0];
          const { precioReal, precioFinal, tieneDescuento } = obtenerPrecios(item);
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
                <div className="flex items-baseline gap-2">
                  {tieneDescuento && (
                    <span className="text-sm text-white/70 line-through">
                      C$ {precioReal.toFixed(2)}
                    </span>
                  )}
                  <p className="text-lg sm:text-xl font-bold text-amber-300 drop-shadow-md">
                    C$ {precioFinal.toFixed(2)}
                  </p>
                </div>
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
        ) : (
          <div className="space-y-4">
            {(vistaCategoria !== 'inicio' || hayBusqueda) && (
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
                    : `${categoriaActualObj?.nombre || ''} (${filtrados.length})`}
                </span>
              </div>
            )}

            {vistaCategoria === 'inicio' && !hayBusqueda && filtrados.length === 0 ? (
              <div className="text-center py-16 text-stone-500 space-y-1">
                <p className="font-medium">No hay artículos seleccionados para el inicio.</p>
                <p className="text-xs">Explora las categorías de arriba o marca artículos con la casita en el panel Admin.</p>
              </div>
            ) : filtrados.length === 0 ? (
              <div className="text-center py-20 text-stone-500">No se encontraron prendas.</div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filtrados.map(renderTarjeta)}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Pie de página */}
      <footer className="max-w-6xl mx-auto px-4 py-8 mt-8 border-t border-stone-200 flex items-center justify-between text-xs text-stone-400">
        <span>© {new Date().getFullYear()} {STORE_NAME}</span>
        <Link to="/admin" className="flex items-center gap-1 hover:text-stone-700 transition">
          <Lock className="w-3.5 h-3.5" />
          Admin
        </Link>
      </footer>

      {/* Aviso flotante (Toast) al agregar producto */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-stone-900 text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2">
          <span>{toast}</span>
        </div>
      )}

      {/* Modal de detalle del producto */}
      {productoModal && (() => {
        const { precioReal, precioFinal, tieneDescuento } = obtenerPrecios(productoModal);
        return (
          <div
            className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
            onClick={() => setProductoModal(null)}
          >
            <div
              className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden grid md:grid-cols-2 max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative bg-black flex items-center justify-center min-h-[300px]">
                {productoModal.producto_media?.length > 0 ? (
                  <>
                    {productoModal.producto_media[mediaIndex].tipo === 'video' ? (
                      <video
                        src={productoModal.producto_media[mediaIndex].url}
                        controls
                        autoPlay
                        loop
                        playsInline
                        className="w-full h-full max-h-[450px] object-contain"
                      />
                    ) : (
                      <img
                        src={productoModal.producto_media[mediaIndex].url}
                        alt={productoModal.nombre}
                        className="w-full h-full max-h-[450px] object-contain"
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

                  <div className="flex items-baseline gap-2.5 mt-3">
                    {tieneDescuento && (
                      <span className="text-base text-stone-400 line-through">
                        C$ {precioReal.toFixed(2)}
                      </span>
                    )}
                    <p className="text-2xl font-bold text-rose-600">
                      C$ {precioFinal.toFixed(2)}
                    </p>
                  </div>

                  {productoModal.descripcion && (
                    <p className="text-sm text-stone-600 mt-3">{productoModal.descripcion}</p>
                  )}

                  {productoModal.tallas?.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs font-semibold text-stone-500 mb-1.5">
                        Talla {productoModal.tallas.length > 1 ? '(elige una):' : ':'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {productoModal.tallas.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              setTallaSel(t);
                              setErrorTalla(false);
                            }}
                            className={`px-3 py-1 rounded-lg text-sm border transition ${
                              tallaSel === t
                                ? 'bg-stone-900 text-white border-stone-900'
                                : errorTalla
                                  ? 'border-red-400 text-red-600'
                                  : 'border-stone-300 hover:border-stone-500'
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                      {errorTalla && (
                        <p className="text-xs text-red-600 mt-1.5">
                          Selecciona una talla antes de agregar al pedido.
                        </p>
                      )}
                    </div>
                  )}

                  {productoModal.colores?.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs font-semibold text-stone-500 mb-1.5">Color:</p>
                      <div className="flex flex-wrap gap-2">
                        {productoModal.colores.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setColorSel(c)}
                            className={`px-3 py-1 rounded-lg text-sm border ${
                              colorSel === c
                                ? 'bg-stone-900 text-white border-stone-900'
                                : 'border-stone-300 hover:border-stone-500'
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => agregarAlCarrito(productoModal, tallaSel, colorSel)}
                  className="w-full mt-6 py-3 bg-stone-900 hover:bg-stone-800 text-white font-semibold rounded-xl flex items-center justify-center gap-2 transition"
                >
                  <ShoppingCart className="w-5 h-5" />
                  Agregar al pedido
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal del Carrito en 2 pasos */}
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

            {/* PASO 1: Revisar y ajustar cantidades */}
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
                            {item.cantidad} ×{' '}
                            {item.precioOriginal && (
                              <span className="line-through text-stone-400 mr-1">
                                C$ {item.precioOriginal.toFixed(2)}
                              </span>
                            )}
                            C$ {item.precio.toFixed(2)} ={' '}
                            <b className="text-rose-600">C$ {(item.precio * item.cantidad).toFixed(2)}</b>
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
                    <span>Subtotal:</span>
                    <span className="text-rose-600">C$ {subtotalCarrito.toFixed(2)}</span>
                  </div>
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

            {/* PASO 2: Datos del cliente y forma de entrega */}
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
                      { id: 'retiro', label: 'Retirar en la tienda', desc: 'Sin costo de envío.' },
                      {
                        id: 'envio_local',
                        label: `Envío local (C$ ${configEnvio.envio_local.toFixed(2)})`,
                        desc: 'Sujeto a cobertura y programación de reparto.',
                      },
                      {
                        id: 'encomienda',
                        label: `Envío por encomienda (C$ ${configEnvio.envio_encomienda.toFixed(2)})`,
                        desc: 'Envío a otros departamentos.',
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
                  <div className="text-xs space-y-1">
                    <div className="flex justify-between text-stone-600">
                      <span>Subtotal:</span>
                      <span>C$ {subtotalCarrito.toFixed(2)}</span>
                    </div>
                    {costoEnvioActual > 0 && (
                      <div className="flex justify-between text-stone-600">
                        <span>Envío:</span>
                        <span>C$ {costoEnvioActual.toFixed(2)}</span>
                      </div>
                    )}
                  </div>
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

            {/* PASO 3: Confirmación */}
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
