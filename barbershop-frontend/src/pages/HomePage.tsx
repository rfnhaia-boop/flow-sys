import { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Scissors, MapPin, Star, SlidersHorizontal, X } from 'lucide-react';
import { barbersApi, postsApi } from '../api/services';
import { BarberCard } from '../components/ui/BarberCard';
import { PostCard } from '../components/ui/PostCard';

type Tab = 'barbers' | 'feed';

const SUGGESTIONS = [
  'São Paulo', 'Rio de Janeiro', 'Belo Horizonte', 'Centro', 'Vila Madalena',
  'Degradê', 'Barba', 'Corte + Barba', 'Coloração', 'Navalhado',
];

export function HomePage() {
  const PAGE_SIZE = 12;
  const [tab, setTab] = useState<Tab>('barbers');
  const [inputValue, setInputValue] = useState('');
  const [query, setQuery] = useState('');
  const [minRating, setMinRating] = useState(0);
  const [page, setPage] = useState(1);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  // Fecha sugestões ao clicar fora
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        suggestionsRef.current && !suggestionsRef.current.contains(e.target as Node) &&
        inputRef.current && !inputRef.current.contains(e.target as Node)
      ) setShowSuggestions(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filteredSuggestions = SUGGESTIONS.filter(s =>
    inputValue.length > 0 && s.toLowerCase().includes(inputValue.toLowerCase())
  );

  const handleSearch = (value?: string) => {
    const term = value ?? inputValue;
    setQuery(term);
    setPage(1);
    setShowSuggestions(false);
  };

  const handleClear = () => {
    setInputValue('');
    setQuery('');
    inputRef.current?.focus();
  };

  const { data: barbers, isLoading: loadingBarbers } = useQuery({
    queryKey: ['barbers', query, minRating, page],
    queryFn: () => barbersApi.search({ q: query || undefined, minRating: minRating || undefined, page, pageSize: PAGE_SIZE }),
  });

  const hasMore = (barbers?.length ?? 0) === PAGE_SIZE;

  const { data: posts, isLoading: loadingPosts } = useQuery({
    queryKey: ['feed'],
    queryFn: () => postsApi.getFeed(),
    enabled: tab === 'feed',
  });

  const hasQuery = query.trim().length > 0;

  return (
    <div className="min-h-screen">

      {/* Hero */}
      <div
        className="pt-16 pb-14 px-4 relative overflow-hidden"
        style={{ background: 'rgba(12,11,9,0.65)', borderBottom: '1px solid var(--line)' }}
      >
        <div className="max-w-2xl mx-auto text-center relative z-10">

          {/* Ornamento */}
          <div className="ornament justify-center mb-5" style={{ maxWidth: 180, margin: '0 auto 20px' }}>
            <div className="line" />
            <Scissors size={13} style={{ color: 'var(--gold)', flexShrink: 0 }} />
            <div className="line" />
          </div>

          <h1
            className="serif font-semibold mb-3 leading-tight hero-on-photo"
            style={{ fontSize: 'clamp(2.4rem,5vw,3.5rem)', color: 'var(--text)', fontFamily: 'var(--font-display)', textShadow: '0 2px 12px rgba(0,0,0,0.8)' }}
          >
            A arte do<br /><em style={{ color: 'var(--gold)', textShadow: '0 2px 16px rgba(0,0,0,0.9)' }}>corte perfeito</em>
          </h1>
          <p className="text-xs uppercase tracking-[0.22em] mb-10 hero-on-photo-muted" style={{ color: 'var(--text-muted)', textShadow: '0 1px 8px rgba(0,0,0,0.9)' }}>
            Reserve com excelência
          </p>

          {/* Barra de busca */}
          <div className="relative">
            <div
              className={`flex items-center gap-3 px-5 py-4 transition-all ${showSuggestions && filteredSuggestions.length > 0 ? 'rounded-t-xl' : 'rounded-xl'}`}
              style={{ background: 'var(--bg2)', border: '1px solid var(--gold-line)' }}
            >
              <Search className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--gold)' }} />
              <input
                ref={inputRef}
                value={inputValue}
                onChange={e => { setInputValue(e.target.value); setShowSuggestions(true); }}
                onKeyDown={e => { if (e.key === 'Enter') handleSearch(); if (e.key === 'Escape') setShowSuggestions(false); }}
                onFocus={() => setShowSuggestions(true)}
                placeholder="Buscar por nome, cidade ou especialidade..."
                className="flex-1 bg-transparent outline-none text-sm"
                style={{ color: 'var(--text)', caretColor: 'var(--gold)' }}
              />
              {inputValue && (
                <button onClick={handleClear} style={{ color: 'var(--text-faint)' }}>
                  <X size={16} />
                </button>
              )}
              <button
                onClick={() => handleSearch()}
                className="text-xs font-semibold px-5 py-2.5 rounded-lg transition-all flex-shrink-0 uppercase tracking-wider"
                style={{ background: 'var(--gold)', color: 'var(--bg)' }}
              >
                Buscar
              </button>
            </div>

            {/* Sugestões dropdown */}
            {showSuggestions && filteredSuggestions.length > 0 && (
              <div
                ref={suggestionsRef}
                className="absolute w-full rounded-b-xl z-50 overflow-hidden"
                style={{ background: 'var(--bg2)', borderLeft: '1px solid var(--gold-line)', borderRight: '1px solid var(--gold-line)', borderBottom: '1px solid var(--gold-line)' }}
              >
                {filteredSuggestions.map(s => (
                  <button
                    key={s}
                    onClick={() => { setInputValue(s); handleSearch(s); }}
                    className="w-full flex items-center gap-3 px-5 py-3 text-left transition-colors"
                    style={{ color: 'var(--text-muted)', borderTop: '1px solid var(--line)' }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--bg3)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                  >
                    <MapPin size={13} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                    <span className="text-sm">{s}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Tags rápidas */}
          <div className="flex flex-wrap justify-center gap-2 mt-5">
            {['Degradê', 'Barba', 'Centro', 'Corte + Barba', 'Navalhado'].map(tag => (
              <button
                key={tag}
                onClick={() => { setInputValue(tag); handleSearch(tag); }}
                className="text-xs font-medium px-4 py-1.5 rounded-full transition-all"
                style={{ color: 'var(--gold)', border: '1px solid var(--gold-line)' }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--gold-soft)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">

        {/* Tabs + filtros */}
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div className="flex gap-0" style={{ borderBottom: '1px solid var(--line)' }}>
            {(['barbers', 'feed'] as const).map((t, i) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className="px-5 py-2.5 text-xs font-medium uppercase tracking-widest transition-all"
                style={{
                  color: tab === t ? 'var(--gold)' : 'var(--text-faint)',
                  borderBottom: tab === t ? '2px solid var(--gold)' : '2px solid transparent',
                  marginBottom: '-1px',
                  letterSpacing: '0.14em',
                }}
              >
                {i === 0 ? 'Barbeiros' : 'Mural'}
              </button>
            ))}
          </div>

          {tab === 'barbers' && (
            <div className="flex items-center gap-3">
              {hasQuery && (
                <div
                  className="flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full"
                  style={{ color: 'var(--gold)', border: '1px solid var(--gold-line)', background: 'var(--gold-soft)' }}
                >
                  <MapPin size={11} />
                  <span>"{query}"</span>
                  <button onClick={handleClear} style={{ color: 'var(--text-faint)' }}>
                    <X size={11} />
                  </button>
                </div>
              )}
              <button
                onClick={() => setShowFilters(s => !s)}
                className="flex items-center gap-1.5 text-xs uppercase tracking-wider px-3 py-1.5 rounded-full transition-all"
                style={{
                  color: showFilters ? 'var(--bg)' : 'var(--text-faint)',
                  background: showFilters ? 'var(--gold)' : 'transparent',
                  border: '1px solid var(--gold-line)',
                }}
              >
                <SlidersHorizontal size={13} /> Filtros
              </button>
            </div>
          )}
        </div>

        {/* Painel de filtros */}
        {showFilters && tab === 'barbers' && (
          <div
            className="rounded-xl p-5 mb-6"
            style={{ background: 'var(--bg2)', border: '1px solid var(--line)' }}
          >
            <p className="text-xs uppercase tracking-widest mb-3" style={{ color: 'var(--text-faint)' }}>Avaliação mínima</p>
            <div className="flex gap-2 flex-wrap">
              {[0, 3, 4, 4.5].map(r => (
                <button
                  key={r}
                  onClick={() => setMinRating(r)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium transition-all"
                  style={{
                    color: minRating === r ? 'var(--bg)' : 'var(--text-muted)',
                    background: minRating === r ? 'var(--gold)' : 'transparent',
                    border: `1px solid ${minRating === r ? 'var(--gold)' : 'var(--line)'}`,
                  }}
                >
                  {r === 0 ? 'Qualquer' : <><Star size={11} fill="currentColor" />{r}+</>}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ABA BARBEIROS */}
        {tab === 'barbers' && (
          <>
            {!loadingBarbers && (
              <p className="text-xs mb-5 uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>
                {hasQuery
                  ? <><span style={{ color: 'var(--text-muted)' }}>{barbers?.length ?? 0}</span> resultado{barbers?.length !== 1 ? 's' : ''} para <span style={{ color: 'var(--gold)' }}>"{query}"</span></>
                  : <><span style={{ color: 'var(--text-muted)' }}>{barbers?.length ?? 0}</span> barbeiro{barbers?.length !== 1 ? 's' : ''} disponív{barbers?.length !== 1 ? 'eis' : 'el'}</>
                }
              </p>
            )}

            {loadingBarbers ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="rounded-xl h-64 animate-pulse" style={{ background: 'var(--bg2)' }} />
                ))}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {barbers?.map(barber => <BarberCard key={barber.id} barber={barber} />)}
                  {!barbers?.length && (
                    <div className="col-span-full text-center py-20">
                      <div
                        className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
                        style={{ background: 'var(--bg2)', border: '1px solid var(--line)' }}
                      >
                        <Scissors className="w-7 h-7" style={{ color: 'var(--text-faint)' }} />
                      </div>
                      <p className="text-base font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Nenhum resultado encontrado</p>
                      <p className="text-sm" style={{ color: 'var(--text-faint)' }}>Tente buscar por outro nome, cidade ou especialidade</p>
                      {hasQuery && (
                        <button onClick={handleClear} className="mt-4 text-sm font-medium hover:underline" style={{ color: 'var(--gold)' }}>
                          Ver todos os barbeiros
                        </button>
                      )}
                    </div>
                  )}
                </div>
                {hasMore && (
                  <div className="flex justify-center mt-8 pb-12">
                    <button
                      onClick={() => setPage(p => p + 1)}
                      className="px-8 py-3 rounded-lg text-xs font-medium uppercase tracking-widest transition-all"
                      style={{ color: 'var(--gold)', border: '1px solid var(--gold-line)' }}
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--gold-soft)'; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                    >
                      Carregar mais barbeiros
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* ABA MURAL */}
        {tab === 'feed' && (
          <div className="max-w-lg mx-auto pb-12">
            {loadingPosts ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="rounded-xl h-96 animate-pulse mb-5" style={{ background: 'var(--bg2)' }} />
              ))
            ) : posts?.length === 0 ? (
              <div className="text-center py-20">
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
                  style={{ background: 'var(--bg2)', border: '1px solid var(--line)' }}
                >
                  <Scissors className="w-7 h-7" style={{ color: 'var(--text-faint)' }} />
                </div>
                <p className="font-semibold" style={{ color: 'var(--text-muted)' }}>Nenhuma publicação ainda</p>
                <p className="text-sm mt-1" style={{ color: 'var(--text-faint)' }}>Os barbeiros ainda não postaram nada</p>
              </div>
            ) : (
              posts?.map(post => (
                <div key={post.id} className="mb-5">
                  <PostCard post={post} />
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
