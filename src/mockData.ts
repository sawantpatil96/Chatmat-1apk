import { Post, Story, Reel, Chat, Notification, StoryHighlight, UserProfile } from './types';

export const CURRENT_USER: UserProfile = {
  username: "m.s.patil_96k",
  fullName: "Mohan Sawant",
  avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80",
  bio: "Digital Creator & Visual Storyteller ✨\nBuilding Chatmat & sharing everyday moments 📸",
  website: "chatmat.app",
  postsCount: 2,
  followersCount: 1480,
  followingCount: 342,
  isPrivate: false
};

export const INITIAL_STORIES: Story[] = [
  {
    id: "s1",
    username: "m.s.patil_96k",
    fullName: "Mohan Sawant",
    userAvatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80",
    mediaUrl: "https://images.unsplash.com/photo-1518791841217-8f162f1e1131?auto=format&fit=crop&w=600&q=80",
    caption: "Morning studio session ✨",
    viewed: false,
    timestamp: "2h ago"
  },
  {
    id: "s2",
    username: "clara_travels",
    fullName: "Clara Bennett",
    userAvatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80",
    mediaUrl: "https://images.unsplash.com/photo-1501854140801-50d01698950b?auto=format&fit=crop&w=600&q=80",
    viewed: false,
    timestamp: "4h ago"
  },
  {
    id: "s3",
    username: "chef_marcos",
    fullName: "Chef Marcos",
    userAvatar: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=150&q=80",
    mediaUrl: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=600&q=80",
    viewed: false,
    timestamp: "6h ago"
  },
  {
    id: "s4",
    username: "sophia_style",
    fullName: "Sophia Chen",
    userAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
    mediaUrl: "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=600&q=80",
    viewed: false,
    timestamp: "8h ago"
  },
  {
    id: "s5",
    username: "lucas_lens",
    fullName: "Lucas Meyer",
    userAvatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80",
    mediaUrl: "https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?auto=format&fit=crop&w=600&q=80",
    viewed: true,
    timestamp: "12h ago"
  }
];

export const INITIAL_POSTS: Post[] = [
  {
    id: "p1",
    username: "clara_travels",
    userAvatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80",
    userLocation: "Ubud, Bali",
    imageUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80",
    caption: "Waking up to mornings like this in Ubud 🌴 Absolute serenity. Can I stay here forever? #travel #bali #ubud #wanderlust #sunset",
    likes: 384,
    likedByCurrentUser: false,
    timestamp: "2 hours ago",
    tags: ["travel", "bali", "ubud", "wanderlust"],
    comments: [
      {
        id: "c1_1",
        username: "lucas_lens",
        userAvatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80",
        text: "The composition of this sunset is breathtaking! Framing is perfect Clara.",
        timestamp: "1h ago",
        likeCount: 12
      },
      {
        id: "c1_2",
        username: "m.s.patil_96k",
        userAvatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80",
        text: "Ubud sunsets never miss! Enjoy every moment 🙌",
        timestamp: "45m ago",
        likeCount: 5
      }
    ]
  },
  {
    id: "p2",
    username: "chef_marcos",
    userAvatar: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=150&q=80",
    userLocation: "Le Petit Bistro, NYC",
    imageUrl: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80",
    caption: "Searing perfection. Grilled ribeye served with roasted garlic, fresh rosemary butter, and crispy fingerling potatoes. 🥩🔥 What's your go-to weekend dinner? #gourmet #chefmode #foodie #steakhouse",
    likes: 512,
    likedByCurrentUser: true,
    timestamp: "4 hours ago",
    tags: ["gourmet", "chefmode", "foodie", "steakhouse"],
    comments: [
      {
        id: "c2_1",
        username: "sophia_style",
        userAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
        text: "Oh my goodness, I need a reservation ASAP! Looks incredible 😍",
        timestamp: "3h ago",
        likeCount: 8
      },
      {
        id: "c2_2",
        username: "nature_pixels",
        userAvatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&q=80",
        text: "The sear on that steak is masterful. Absolute perfection Chef!",
        timestamp: "2h ago",
        likeCount: 15
      }
    ]
  },
  {
    id: "p3",
    username: "sophia_style",
    userAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
    userLocation: "Milano Fashion District",
    imageUrl: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=800&q=80",
    caption: "Styling bright monochromes for the spring transitions 💛 Bold, expressive, and ready to capture the cobblestone lanes of Milan. Full fit details in bio! #fashionblogger #styleinspo #milanfashion #yellowdress",
    likes: 279,
    likedByCurrentUser: false,
    timestamp: "1 day ago",
    tags: ["fashionblogger", "styleinspo", "milanfashion", "yellowdress"],
    comments: [
      {
        id: "c3_1",
        username: "clara_travels",
        userAvatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80",
        text: "This yellow is EVERYTHING on you! Incredible style!",
        timestamp: "18h ago",
        likeCount: 9
      }
    ]
  },
  {
    id: "p4",
    username: "lucas_lens",
    userAvatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80",
    userLocation: "Yosemite National Park",
    imageUrl: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=800&q=80",
    caption: "Standing above the clouds. Catching the sunrise over Yosemite Valley after an alpine start. Words cannot describe this scale. 🌲🏔️ #landscapephotography #yosemite #nature #mountains",
    likes: 832,
    likedByCurrentUser: false,
    timestamp: "2 days ago",
    tags: ["landscapephotography", "yosemite", "nature", "mountains"],
    comments: []
  }
];

export const INITIAL_REELS: Reel[] = [
  {
    id: "r1",
    username: "clara_travels",
    userAvatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80",
    mediaUrl: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80",
    caption: "Chasing waterfalls in Yosemite! 💦 Stumbled upon this hidden canyon during our afternoon hike. Nature is the ultimate architect. 🌲✨ #reels #explorepage #waterfall #adventure #optoutside",
    likes: 1243,
    likedByCurrentUser: false,
    commentsCount: 92,
    musicTrack: "Clara Travels • Original Audio"
  },
  {
    id: "r2",
    username: "chef_marcos",
    userAvatar: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=150&q=80",
    mediaUrl: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80",
    caption: "The secret to 48-hour sourdough neapolitan crust! 🍕 Perfectly charred leopard spots, airy cornicione, and dynamic fresh mozzarella stretch. Who wants a slice? 👇 #pizzatime #baking #satisfying #foodporn",
    likes: 4891,
    likedByCurrentUser: true,
    commentsCount: 312,
    musicTrack: "Sourdough Grooves • Acoustic Vibe"
  },
  {
    id: "r3",
    username: "sophia_style",
    userAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
    mediaUrl: "https://images.unsplash.com/photo-1492707892479-7bc8d5a4ee93?auto=format&fit=crop&w=800&q=80",
    caption: "3 ways to style vintage oversized trench coats this autumn 🧥 Style 1, 2, or 3? Let me know in the comments! 👇 Save for layout inspiration. #ootd #fallstyle #vintagefashion #grwm",
    likes: 3129,
    likedByCurrentUser: false,
    commentsCount: 154,
    musicTrack: "Paris Café Jazz Ensemble • Vintage Beats"
  }
];

export const SNAP_PRESETS = [
  {
    id: "preset_rooftop",
    label: "Rooftop Sunset",
    imageUrl: "/src/assets/images/snap_sunset_rooftop_1795422248229.jpg"
  },
  {
    id: "preset_coffee",
    label: "Morning Matcha",
    imageUrl: "/src/assets/images/snap_coffee_morning_1795422248426.jpg"
  },
  {
    id: "preset_studio",
    label: "Studio Desk",
    imageUrl: "/src/assets/images/snap_studio_desk_1795422249374.jpg"
  }
];

export const INITIAL_CHATS: Chat[] = [
  {
    id: "ch1",
    username: "clara_travels",
    userAvatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80",
    online: true,
    messages: [
      { id: "m1", text: "Hey there! Loved your latest design layout for the mobile portfolio.", sender: "them", timestamp: "Yesterday", saved: true },
      { id: "m2", text: "Thank you so much Clara! That means a lot coming from you.", sender: "me", timestamp: "Yesterday", saved: true, seen: true },
      { id: "m4", text: "I'm thinking about visiting Japan next spring! Would love to get some tips on photography spots.", sender: "me", timestamp: "1h ago" },
      { id: "m5", text: "Oh, I have a massive curated map with hidden gems in Kyoto! Sending you a snap right now.", sender: "them", timestamp: "30m ago" },
      {
        id: "m5_snap",
        text: "Photo Snap",
        sender: "them",
        timestamp: "2m ago",
        type: "snap",
        snapImageUrl: "/src/assets/images/snap_sunset_rooftop_1795422248229.jpg",
        snapCaption: "Golden hour hits different from here ✨",
        snapDuration: 5,
        snapStatus: "unopened"
      }
    ]
  },
  {
    id: "ch2",
    username: "chef_marcos",
    userAvatar: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=150&q=80",
    online: false,
    messages: [
      { id: "m6", text: "Yo! We are doing a tasting menu preview at Le Petit Bistro next Thursday. You free?", sender: "them", timestamp: "3 days ago", saved: true },
      { id: "m7", text: "Absolutely, wouldn't miss it for the world! Do you need any graphics for the custom menu card?", sender: "me", timestamp: "3 days ago", saved: true, seen: true },
      { id: "m8", text: "That would be epic! Simple, sleek slate background with gold serif text.", sender: "them", timestamp: "2 days ago" }
    ]
  },
  {
    id: "ch3",
    username: "sophia_style",
    userAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
    online: true,
    messages: [
      { id: "m9", text: "Hey, are you available for a photoshoot project next month in LA?", sender: "them", timestamp: "4h ago" },
      {
        id: "m9_snap",
        text: "Photo Snap",
        sender: "them",
        timestamp: "12m ago",
        type: "snap",
        snapImageUrl: "/src/assets/images/snap_coffee_morning_1795422248426.jpg",
        snapCaption: "Morning matcha before the shoot 🍵",
        snapDuration: 5,
        snapStatus: "unopened"
      }
    ]
  }
];

export const INITIAL_NOTIFICATIONS: Notification[] = [
  {
    id: "n1",
    type: "like",
    username: "clara_travels",
    userAvatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80",
    time: "4m",
    text: "liked your post.",
    postImage: "https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=150&q=80",
    postId: "p1",
    read: false
  },
  {
    id: "n_mention_1",
    type: "mention",
    username: "clara_travels",
    userAvatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80",
    time: "14m",
    text: 'mentioned you in a comment: "Inspired by @m.s.patil_96k on this shot!"',
    postImage: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80",
    postId: "p1",
    mentionSource: "comment",
    read: false
  },
  {
    id: "n2",
    type: "comment",
    username: "lucas_lens",
    userAvatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80",
    time: "25m",
    text: "commented: 'Unbelievable work! Your use of typography is immaculate.'",
    postImage: "https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=150&q=80",
    postId: "p1",
    read: false
  },
  {
    id: "n3",
    type: "follow",
    username: "nature_pixels",
    userAvatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&q=80",
    time: "2h",
    text: "started following you.",
    isFollowingBack: false,
    read: false
  },
  {
    id: "n4",
    type: "like",
    username: "chef_marcos",
    userAvatar: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=150&q=80",
    time: "5h",
    text: "liked your post.",
    postImage: "https://images.unsplash.com/photo-1500462918059-b1a0cb512f1d?auto=format&fit=crop&w=150&q=80",
    postId: "p2",
    read: true
  },
  {
    id: "n5",
    type: "follow",
    username: "sophia_style",
    userAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
    time: "1d",
    text: "started following you.",
    isFollowingBack: true,
    read: true
  }
];

export const EXPLORE_POSTS = [
  { id: "ex1", imageUrl: "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=500&q=80", isGridSpan: true, views: "1.2k" },
  { id: "ex2", imageUrl: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=500&q=80", isGridSpan: false, views: "842" },
  { id: "ex3", imageUrl: "https://images.unsplash.com/photo-1472214222541-d510753a49fa?auto=format&fit=crop&w=500&q=80", isGridSpan: false, views: "904" },
  { id: "ex4", imageUrl: "https://images.unsplash.com/photo-1488590528505-98d2b5aba04b?auto=format&fit=crop&w=500&q=80", isGridSpan: false, views: "2.5k" },
  { id: "ex5", imageUrl: "https://images.unsplash.com/photo-1502082553048-f009c37129b9?auto=format&fit=crop&w=500&q=80", isGridSpan: false, views: "1.1k" },
  { id: "ex6", imageUrl: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=500&q=80", isGridSpan: true, views: "3.7k" },
  { id: "ex7", imageUrl: "https://images.unsplash.com/photo-1490730141103-6cac27aaab94?auto=format&fit=crop&w=500&q=80", isGridSpan: false, views: "710" },
  { id: "ex8", imageUrl: "https://images.unsplash.com/photo-1501183007986-d0d080b147f9?auto=format&fit=crop&w=500&q=80", isGridSpan: false, views: "520" },
  { id: "ex9", imageUrl: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=500&q=80", isGridSpan: false, views: "1.8k" },
];

export const INITIAL_HIGHLIGHTS: StoryHighlight[] = [
  {
    id: "hl1",
    title: "Studio",
    coverUrl: "https://images.unsplash.com/photo-1518791841217-8f162f1e1131?auto=format&fit=crop&w=600&q=80",
    storyIds: ["s1"],
    mediaUrls: [
      "https://images.unsplash.com/photo-1518791841217-8f162f1e1131?auto=format&fit=crop&w=600&q=80"
    ],
    createdAt: "2 days ago"
  }
];
