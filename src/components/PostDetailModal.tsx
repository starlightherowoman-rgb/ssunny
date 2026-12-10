import { useEffect } from 'react';
import { Building2, ExternalLink, MessageSquare, Phone, X } from 'lucide-react';
import type { BlogPostItem } from '../types';

interface PostDetailModalProps {
  post: BlogPostItem | null;
  phone: string;
  onClose: () => void;
  onInquire: (postTitle: string) => void;
}

export function PostDetailModal({
  post,
  phone,
  onClose,
  onInquire,
}: PostDetailModalProps) {
  useEffect(() => {
    if (!post) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [post, onClose]);

  if (!post) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-modal-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-6 py-4 backdrop-blur-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="text-[#0F233C]">{post.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-tabular">{post.formattedDate}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="상세 창 닫기"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F233C]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 sm:p-8">
          <h3
            id="post-modal-title"
            className="text-xl font-bold leading-snug tracking-tight text-slate-900 sm:text-2xl"
          >
            {post.title}
          </h3>

          <div className="mt-5 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
            {post.thumbnail ? (
              <img
                src={post.thumbnail}
                alt={post.title}
                referrerPolicy="no-referrer"
                className="aspect-[16/9] w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500">
                <Building2 className="h-8 w-8 stroke-[1.5]" />
                <span className="text-xs font-medium">경동미르웰공인중개사사무소 블로그 소식</span>
              </div>
            )}
          </div>

          <p className="mt-6 text-[15px] leading-relaxed text-slate-700">
            {post.summary || '자세한 매물 사진과 세부 조건은 네이버 블로그 원문에서 확인하실 수 있습니다.'}
          </p>

          {post.tags.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-slate-100 pt-4 text-xs text-slate-500">
              {post.tags.map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
            </div>
          )}

          <div className="mt-7 flex flex-col gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <a
              href={`tel:${phone.replace(/[^\d]/g, '')}`}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Phone className="h-4 w-4 text-[#0F233C]" />
              <span className="font-tabular">{phone}</span>
            </a>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onInquire(post.title);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#0F233C] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F233C] transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <MessageSquare className="h-4 w-4" />
                <span>이 매물 상담 문의</span>
              </button>
              <a
                href={post.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F233C] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#193558] whitespace-nowrap"
              >
                <span>블로그 원문 보기</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
