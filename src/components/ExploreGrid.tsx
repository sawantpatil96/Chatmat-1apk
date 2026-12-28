import React, { useState } from 'react';
import { Search, Heart, MessageCircle, X, MapPin } from 'lucide-react';
import { EXPLORE_POSTS } from '../mockData';

interface ExploreGridProps {
  onAddPostToFeed?: (post: any) => void;
  onOpenProfile?: (username: string) => void;
}

export default function ExploreGrid({ onAddPostToFeed, onOpenProfile }: ExploreGridProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPost, setSelectedPost] = useState<any>(null);

  // Filter posts based on search query (could simulate categories/tags)
  const filteredPosts = EXPLORE_POSTS.filter(() => {
    if (!searchQuery) return true;
    // Just simple random layout filtering or preset tags based on query
    return Math.random() > 0.3; 
  });

  // Mock post metadata for details popup
  const getMockDetails = (id: string) => {
    const creators = ["nature_pixels", "clara_travels", "sophia_style", "lucas_lens", "creative_mind"];
    const locations = ["Vatican City, Rome", "Tahoe Lake, CA", "Shibuya, Tokyo", "Chamonix, France", "Cape Town, SA"];
    const captions = [
      "Staring out into the horizon... Pure bliss.",
      "Hidden alleyways hold the most beautiful stories.",
      "Finding geometry in the urban shadows.",
      "Caffeine morning stops in tiny corner cafes.",
      "The color gradient of this evening is simply unreal!"
    ];

    const idx = parseInt(id.replace(/\D/g, '')) || 0;
    
    return {
      id,
      username: creators[idx % creators.length],
      avatar: `https://images.unsplash.com/photo-${1500000000000 + (idx * 10000)}?auto=format&fit=crop&w=80&q=80`,
      location: locations[idx % locations.length],
      caption: captions[idx % captions.length] + " 📸✨ #discover #explore #vibes #photooftheday",
      likes: 240 + (idx * 55),
      comments: [
        { id: "mc1", username: "lucas_lens", text: "This is beautiful! Love the high-contrast toning." },
        { id: "mc2", username: "clara_travels", text: "Adding this location to my bucket list immediately!" }
      ]
    };
  };

  return (
    <div id="explore-tab-container" className="pb-24 pt-4 px-4 max-w-4xl mx-auto space-y-6">
      {/* Search Header */}
      <div className="relative w-full max-w-lg mx-auto" id="explore-search-bar">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
        <input 
          type="text"
          placeholder="Search creators, hashtags, or topics..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-zinc-100 dark:bg-zinc-900 border-none rounded-full py-3 pl-11 pr-5 text-sm text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
        />
      </div>

      {/* Bento Grid */}
      <div 
        id="explore-bento-grid"
        className="grid grid-cols-3 gap-1 md:gap-2.5 auto-rows-[120px] md:auto-rows-[190px]"
      >
        {filteredPosts.map((item, idx) => {
          // Instagram Style Bento Spanning logic:
          // Every 5th post (e.g. idx % 9 === 0 or idx % 9 === 5) can span 2 rows and 2 columns
          const shouldSpan = (idx % 9 === 0) || (idx % 9 === 4);

          return (
            <div
              key={item.id}
              onClick={() => setSelectedPost({ ...item, ...getMockDetails(item.id) })}
              id={`explore-card-${item.id}`}
              className={`relative bg-zinc-100 dark:bg-zinc-900 overflow-hidden cursor-pointer group shadow-sm rounded-md md:rounded-lg
                ${shouldSpan ? 'col-span-2 row-span-2' : 'col-span-1 row-span-1'}
              `}
            >
              <img 
                src={item.imageUrl} 
                alt="Explore post" 
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                referrerPolicy="no-referrer"
              />

              {/* Hover Dark Glassmorphism Overlay */}
              <div 
                id={`explore-hover-overlay-${item.id}`}
                className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-6 text-white text-sm md:text-base font-bold z-10"
              >
                <div className="flex items-center gap-1.5">
                  <Heart className="h-5 w-5 fill-white" />
                  <span>{120 + (idx * 24)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MessageCircle className="h-5 w-5 fill-white" />
                  <span>{12 + (idx * 2)}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Detail Overlay Modal */}
      {selectedPost && (
        <div 
          id="explore-detail-modal"
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setSelectedPost(null)}
        >
          <div 
            id="explore-detail-container"
            className="bg-white dark:bg-zinc-950 rounded-2xl w-full max-w-3xl overflow-hidden flex flex-col md:flex-row h-auto max-h-[90vh] shadow-2xl border border-zinc-200 dark:border-zinc-800"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Left side Image */}
            <div className="flex-1 bg-black flex items-center justify-center relative min-h-[300px] md:min-h-0">
              <img 
                src={selectedPost.imageUrl} 
                alt="Selected Post" 
                className="w-full h-full object-contain max-h-[60vh] md:max-h-none"
                id="explore-detail-main-img"
                referrerPolicy="no-referrer"
              />
              <button 
                onClick={() => setSelectedPost(null)}
                className="md:hidden absolute top-4 right-4 bg-black/50 text-white rounded-full p-1.5 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Right side Metadata */}
            <div className="w-full md:w-[350px] flex flex-col bg-white dark:bg-zinc-950 p-4" id="explore-detail-meta">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-900 pb-3">
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedPost.username;
                    setSelectedPost(null);
                    onOpenProfile?.(target);
                  }}
                  className="flex items-center gap-3 cursor-pointer group text-left"
                >
                  <div className="h-8 w-8 rounded-full overflow-hidden bg-zinc-200">
                    <img src={selectedPost.avatar} alt={selectedPost.username} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white group-hover:underline">@{selectedPost.username}</h3>
                    {selectedPost.location && (
                      <span className="text-[10px] text-zinc-400 flex items-center gap-0.5"><MapPin className="h-2.5 w-2.5 inline" /> {selectedPost.location}</span>
                    )}
                  </div>
                </button>
                <button 
                  onClick={() => setSelectedPost(null)}
                  className="hidden md:block text-zinc-400 hover:text-black dark:hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Body / Scroll Content */}
              <div className="flex-1 overflow-y-auto py-4 space-y-4 text-xs leading-relaxed" id="explore-detail-comments">
                {/* Caption */}
                <p className="text-zinc-700 dark:text-zinc-300">
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedPost.username;
                      setSelectedPost(null);
                      onOpenProfile?.(target);
                    }}
                    className="font-bold mr-1 text-zinc-900 dark:text-white hover:underline cursor-pointer"
                  >
                    @{selectedPost.username}
                  </button>
                  {selectedPost.caption}
                </p>

                <div className="border-t border-zinc-100 dark:border-zinc-900 pt-3 space-y-3">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Featured Comments</p>
                  {selectedPost.comments.map((comment: any) => (
                    <p key={comment.id} className="text-zinc-800 dark:text-zinc-200">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPost(null);
                          onOpenProfile?.(comment.username);
                        }}
                        className="font-bold mr-1.5 text-zinc-950 dark:text-white hover:underline cursor-pointer"
                      >
                        @{comment.username}
                      </button>
                      {comment.text}
                    </p>
                  ))}
                </div>
              </div>

              {/* Footer */}
              <div className="border-t border-zinc-100 dark:border-zinc-900 pt-3 flex items-center justify-between shrink-0">
                <div>
                  <span className="text-sm font-bold block text-zinc-900 dark:text-white">{selectedPost.likes} Likes</span>
                  <span className="text-[9px] text-zinc-400 uppercase tracking-wider">Explore Spotlight</span>
                </div>
                <button 
                  onClick={() => {
                    if (onAddPostToFeed) {
                      onAddPostToFeed(selectedPost);
                    }
                    setSelectedPost(null);
                  }}
                  className="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs px-3.5 py-2 rounded-full cursor-pointer transition-colors"
                  id="explore-repost-btn"
                >
                  Pin to Feed
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
