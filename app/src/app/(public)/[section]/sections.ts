export const sections: Record<string, { table: string; title: string }> = {
  blog: { table: "blog_posts", title: "Blog" },
  news: { table: "news_posts", title: "Yangiliklar" },
  guides: { table: "guides", title: "Qo‘llanmalar" },
};
export type Post = { id: string; slug: string; title: string; excerpt: string; body: string; cover_url: string | null; published_at: string };
