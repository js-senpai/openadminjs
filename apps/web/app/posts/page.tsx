import Link from "next/link";
import { listPublicRecords, PUBLIC_POST_MAX_PAGE, PUBLIC_POST_PAGE_SIZE } from "../../lib/openadmin-client";

export const dynamic = "force-dynamic";

export default async function PostsPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const { page: requested } = await searchParams;
  const page = typeof requested === "string" && /^[1-9][0-9]{0,3}$/.test(requested) && Number(requested) <= PUBLIC_POST_MAX_PAGE
    ? Number(requested) : 1;
  const posts = await listPublicRecords("posts", page);

  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-normal">Posts</h1>
      <div className="mt-8 grid gap-4">
        {posts.map((post) => (
          <Link key={post.id} href={`/posts/${encodeURIComponent(post.slug ?? post.id)}`} className="rounded-md border border-slate-200 bg-white p-5">
            <h2 className="font-semibold">{String(post.title)}</h2>
            <p className="mt-2 text-sm text-slate-600">{String(post.excerpt)}</p>
          </Link>
        ))}
      </div>
      {posts.length === 0 && <p className="mt-6">No posts on this page.</p>}
      <nav className="mt-8 flex items-center gap-4" aria-label="Posts pagination">
        {page > 1 && <Link href={page === 2 ? "/posts" : "/posts?page=" + (page - 1)}>Previous</Link>}
        <span>Page {page}</span>
        {posts.length === PUBLIC_POST_PAGE_SIZE && page < PUBLIC_POST_MAX_PAGE && <Link href={"/posts?page=" + (page + 1)}>Next</Link>}
      </nav>
    </main>
  );
}
