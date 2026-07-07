import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, Share2, ChevronLeft, ChevronRight, Send, X } from 'lucide-react';
import { postsApi } from '../../api/services';
import { useAuth } from '../../contexts/AuthContext';
import type { Post } from '../../types';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';

interface Props {
  post: Post;
}

interface Comment {
  id: string;
  userName: string;
  userPhotoUrl?: string;
  content: string;
  createdAt: string;
}

export function PostCard({ post }: Props) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [currentPhoto, setCurrentPhoto] = useState(0);
  const [liked, setLiked] = useState(post.isLikedByCurrentUser);
  const [likesCount, setLikesCount] = useState(post.likesCount);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');

  // Busca comentários quando expandido
  const { data: comments = [] } = useQuery<Comment[]>({
    queryKey: ['comments', post.id],
    queryFn: () => api.get(`/posts/${post.id}/comments`).then(r => r.data),
    enabled: showComments,
  });

  const addComment = useMutation({
    mutationFn: (content: string) =>
      api.post(`/posts/${post.id}/comments`, { content }).then(r => r.data),
    onSuccess: () => {
      setCommentText('');
      qc.invalidateQueries({ queryKey: ['comments', post.id] });
      qc.invalidateQueries({ queryKey: ['feed'] });
    },
    onError: () => toast.error('Erro ao comentar.'),
  });

  const handleLike = async () => {
    if (!user) { toast.error('Faça login para curtir.'); return; }
    try {
      const result = await postsApi.toggleLike(post.id);
      setLiked(result.liked);
      setLikesCount(result.likesCount);
    } catch { /* ignore */ }
  };

  const handleComment = () => {
    if (!user) { toast.error('Faça login para comentar.'); return; }
    if (!commentText.trim()) return;
    addComment.mutate(commentText.trim());
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/barbers/${post.barberProfileId}`;
    const shareData = {
      title: `${post.shopName} no BarberShop`,
      text: post.caption ? `${post.caption} — ${post.barberName}` : `Confira o trabalho de ${post.barberName}!`,
      url,
    };
    if (navigator.share && navigator.canShare?.(shareData)) {
      try { await navigator.share(shareData); } catch { /* usuário cancelou */ }
    } else {
      await navigator.clipboard.writeText(url);
      toast.success('Link copiado!');
    }
  };

  return (
    <div className="rounded-xl overflow-hidden" style={{ background: 'var(--bg2)', border: '1px solid var(--line)' }}>

      {/* Cabeçalho */}
      <div className="flex items-center gap-3 p-4">
        <Link to={`/barbers/${post.barberProfileId}`}>
          {post.profilePhotoUrl ? (
            <img src={post.profilePhotoUrl} alt="" className="w-10 h-10 rounded-full object-cover" style={{ border: '1.5px solid var(--gold-line)' }} />
          ) : (
            <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm serif" style={{ background: 'var(--gold-deep)', color: 'var(--gold-bright)', border: '1.5px solid var(--gold-line)', fontFamily: 'var(--font-display)', fontStyle: 'italic' }}>
              {post.barberName[0]}
            </div>
          )}
        </Link>
        <div className="flex-1 min-w-0">
          <Link to={`/barbers/${post.barberProfileId}`} className="font-semibold block truncate transition-colors" style={{ color: 'var(--text)' }}>
            {post.shopName}
          </Link>
          <p className="text-xs" style={{ color: 'var(--text-faint)' }}>
            {post.barberName} · {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true, locale: ptBR })}
          </p>
        </div>
        <Link to={`/barbers/${post.barberProfileId}`}
          className="text-xs font-medium px-3 py-1 rounded-full transition-colors flex-shrink-0 uppercase tracking-wider"
          style={{ color: 'var(--gold)', border: '1px solid var(--gold-line)' }}>
          Agendar
        </Link>
      </div>

      {/* Fotos */}
      {post.photoUrls.length > 0 && (
        <div className="relative aspect-square bg-gray-100 dark:bg-gray-900">
          <img src={post.photoUrls[currentPhoto]} alt="" className="w-full h-full object-cover" />
          {post.photoUrls.length > 1 && (
            <>
              <button onClick={() => setCurrentPhoto(p => Math.max(0, p - 1))}
                className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/40 rounded-full flex items-center justify-center text-white hover:bg-black/60 transition-colors">
                <ChevronLeft size={16} />
              </button>
              <button onClick={() => setCurrentPhoto(p => Math.min(post.photoUrls.length - 1, p + 1))}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/40 rounded-full flex items-center justify-center text-white hover:bg-black/60 transition-colors">
                <ChevronRight size={16} />
              </button>
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                {post.photoUrls.map((_, i) => (
                  <div key={i} className={`w-1.5 h-1.5 rounded-full ${i === currentPhoto ? 'bg-white' : 'bg-white/50'}`} />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Ações */}
      <div className="px-4 pt-3 pb-1">
        <div className="flex items-center gap-4 mb-2">
          <button onClick={handleLike}
            className="flex items-center gap-1.5 transition-all"
            style={{ color: liked ? '#e05a5a' : 'var(--text-faint)' }}>
            <Heart size={19} className={liked ? 'fill-current' : ''} />
            <span className="text-sm">{likesCount}</span>
          </button>
          <button onClick={() => setShowComments(s => !s)}
            className="flex items-center gap-1.5 transition-colors"
            style={{ color: showComments ? 'var(--gold)' : 'var(--text-faint)' }}>
            <MessageCircle size={19} />
            <span className="text-sm">{post.commentsCount}</span>
          </button>
          <button onClick={handleShare} title="Compartilhar" className="flex items-center gap-1.5 transition-colors ml-auto" style={{ color: 'var(--text-faint)' }}>
            <Share2 size={19} />
          </button>
        </div>
        {post.caption && (
          <p className="text-sm mb-3" style={{ color: 'var(--text-muted)' }}>
            <Link to={`/barbers/${post.barberProfileId}`} className="font-semibold mr-1 hover:underline" style={{ color: 'var(--text)' }}>
              {post.barberName}
            </Link>
            {post.caption}
          </p>
        )}
      </div>

      {/* Seção de comentários */}
      {showComments && (
        <div style={{ borderTop: '1px solid var(--line)' }}>
          {comments.length > 0 && (
            <div className="px-4 py-3 space-y-3 max-h-48 overflow-y-auto">
              {comments.map(c => (
                <div key={c.id} className="flex gap-2">
                  {c.userPhotoUrl ? (
                    <img src={c.userPhotoUrl} alt="" className="w-7 h-7 rounded-full object-cover flex-shrink-0" />
                  ) : (
                    <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0" style={{ background: 'var(--gold-deep)', color: 'var(--gold-bright)' }}>
                      {c.userName[0]}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                      <span className="font-semibold mr-1" style={{ color: 'var(--text)' }}>{c.userName}</span>
                      {c.content}
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-faint)' }}>
                      {formatDistanceToNow(new Date(c.createdAt), { addSuffix: true, locale: ptBR })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
          {comments.length === 0 && (
            <p className="text-xs px-4 py-3" style={{ color: 'var(--text-faint)' }}>Seja o primeiro a comentar.</p>
          )}
          {user ? (
            <div className="flex items-center gap-2 px-4 py-3" style={{ borderTop: '1px solid var(--line)' }}>
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0" style={{ background: 'var(--gold-deep)', color: 'var(--gold-bright)' }}>
                {user.name[0].toUpperCase()}
              </div>
              <input
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleComment(); } }}
                placeholder="Escreva um comentário..."
                className="flex-1 text-sm rounded-full px-4 py-1.5 outline-none"
                style={{ background: 'var(--bg3)', border: '1px solid var(--line)', color: 'var(--text)' }}
              />
              <button
                onClick={handleComment}
                disabled={!commentText.trim() || addComment.isPending}
                className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-colors disabled:opacity-40"
                style={{ background: 'var(--gold)', color: 'var(--bg)' }}
              >
                {addComment.isPending ? (
                  <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Send size={13} />
                )}
              </button>
            </div>
          ) : (
            <p className="text-xs text-center py-3" style={{ color: 'var(--text-faint)' }}>
              <Link to="/login" className="font-medium hover:underline" style={{ color: 'var(--gold)' }}>Faça login</Link> para comentar.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
