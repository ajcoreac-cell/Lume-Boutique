import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { Search, MessageCircle, Play, X, ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';

const WHATSAPP_NUMBER = '50582788092';
const STORE_NAME = 'Lumé Boutique';

export default function Catalogo() {
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [categoriaActiva, setCategoriaActiva] = useState('todas');
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [productoModal, setProductoModal] = useState(null);
  const [mediaIndex, setMediaIndex] = useState(0);
  const [tallaSel, setTallaSel] = useState('');
  const [colorSel, setColorSel] = useState('');
  const [errorTalla, setErrorTalla] = useState(false);

  useEffect(() => {
    cargarDatos();
  }, []);

  async function cargarDatos() {
    setCargando(true);
    const [{ data: cats }, { data: prods }] = await Promise.all([
      supabase.from('categorias').select('*').order('nombre', { ascending: true }),
      supabase
        .from('productos')
        .select('*, categorias(nombre), producto_media(*)')
        .eq('activo', true)
        .order('creado_en', { ascending: false }),
    ]);

    if (cats) setCategorias(cats);
    if (prods) {
      const ordenados = prods.map((p) => ({
        ...p,
        producto_media: (p.producto_media || []).sort((a, b) => a.orden - b.orden),
      }));
      setProductos(ordenados);
    }
    setCargando(false);
  }

  function abrirModal(prod) {
    setProductoModal(prod);
    setMediaIndex(0);
    // Solo autoselecciona si hay una única talla o un único color
    setTallaSel(prod.tallas?.length === 1 ? prod.tallas[0] : '');
    setColorSel(prod.colores?.length === 1 ? prod.colores[0] : '');
    setErrorTalla(false);
  }

  function pedirPorWhatsApp(prod, talla, color) {
    // Si tiene varias tallas y no eligió una, bloquea el envío y avisa
    if (prod.tallas?.length > 1 && !talla) {
      setErrorTalla(true);
      return;
    }

    const detalles = [
      talla ? `Talla: ${talla}` : null,
      color ? `Color: ${color}` : null,
    ].filter(Boolean).join(' | ');

    const mensaje = `¡Hola ${STORE_NAME}! Me interesa esta prenda:\n\n*${prod.nombre}*\nPrecio: C$ ${Number(prod.precio_venta).toFixed(2)}\n${detalles ? detalles + '\n' : ''}\n¿Está disponible?`;
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank');
  }

  const filtrados = productos.filter((p) => {
    const coincideCat = categoriaActiva === 'todas' || p.categoria_id === categoriaActiva;
    const coincideBusq = p.nombre.toLowerCase().includes(busqueda.toLowerCase());
    return coincideCat && coincideBusq;
  });

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt={STORE_NAME}
              className="h-9 w-auto object-contain rounded-lg"
            />
            <h1 className="text-xl font-bold tracking-tight">{STORE_NAME}</h1>
        </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar prenda..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm bg-stone-100 rounded-full focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
        </div>

        {/* Categorías */}
        <div className="max-w-6xl mx-auto px-4 pb-3 flex gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setCategoriaActiva('todas')}
            className={`px-4 py-1.5 rounded-full text-sm whitespace-nowrap transition ${
              categoriaActiva === 'todas'
                ? 'bg-stone-900 text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            Todas
          </button>
          {categorias.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategoriaActiva(c.id)}
              className={`px-4 py-1.5 rounded-full text-sm whitespace-nowrap transition ${
                categoriaActiva === c.id
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              {c.nombre}
            </button>
          ))}
        </div>
      </header>

      {/* Grid de productos */}
      <main className="max-w-6xl mx-auto px-4 py-6">
        {cargando ? (
          <div className="text-center py-20 text-stone-500">Cargando catálogo...</div>
        ) : filtrados.length === 0 ? (
          <div className="text-center py-20 text-stone-500">No se encontraron prendas.</div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filtrados.map((prod) => {
              const portada = prod.producto_media?.[0];
              const tieneVideo = prod.producto_media?.some((m) => m.tipo === 'video');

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

                    {prod.stock <= 0 && (
                      <span className="absolute top-2 left-2 bg-stone-900/80 text-white text-xs px-2.5 py-1 rounded-full">
                        Agotado
                      </span>
                    )}
                  </div>

                  <div className="p-3">
                    <p className="text-xs text-stone-400">{prod.categorias?.nombre || 'General'}</p>
                    <h2 className="font-semibold text-sm truncate mt-0.5">{prod.nombre}</h2>
                    <div className="flex items-center justify-between mt-2">
                      <span className="font-bold text-rose-600">
                        C$ {Number(prod.precio_venta).toFixed(0)}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (prod.tallas?.length > 1) {
                            abrirModal(prod);
                          } else {
                            pedirPorWhatsApp(prod, prod.tallas?.[0], prod.colores?.[0]);
                          }
                        }}
                        className="p-2 bg-emerald-500 text-white rounded-full hover:bg-emerald-600 transition"
                        title={prod.tallas?.length > 1 ? 'Elegir talla' : 'Pedir por WhatsApp'}
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal de detalle con galería de fotos y videos */}
      {productoModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setProductoModal(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden grid md:grid-cols-2 max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Galería */}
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
                          setMediaIndex((i) =>
                            i === 0 ? productoModal.producto_media.length - 1 : i - 1
                          )
                        }
                        className="absolute left-2 bg-white/80 p-1.5 rounded-full"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() =>
                          setMediaIndex((i) =>
                            i === productoModal.producto_media.length - 1 ? 0 : i + 1
                          )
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

            {/* Info */}
            <div className="p-5 flex flex-col justify-between overflow-y-auto">
              <div>
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-xs text-stone-400">
                      {productoModal.categorias?.nombre || 'General'}
                    </p>
                    <h2 className="text-xl font-bold mt-0.5">{productoModal.nombre}</h2>
                  </div>
                  <button
                    onClick={() => setProductoModal(null)}
                    className="p-1 rounded-full hover:bg-stone-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <p className="text-2xl font-bold text-rose-600 mt-3">
                  C$ {Number(productoModal.precio_venta).toFixed(2)}
                </p>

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
                                ? 'border-red-400 text-red-600 hover:border-red-600'
                                : 'border-stone-300 hover:border-stone-500'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                    {errorTalla && (
                      <p className="text-xs text-red-600 mt-1.5">
                        Por favor, selecciona una talla antes de enviar tu consulta.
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
                onClick={() => pedirPorWhatsApp(productoModal, tallaSel, colorSel)}
                className="w-full mt-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-xl flex items-center justify-center gap-2 transition"
              >
                <MessageCircle className="w-5 h-5" />
                Pedir por WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
