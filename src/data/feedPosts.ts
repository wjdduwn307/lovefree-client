import { api, ApiError, signedIn } from "../lib/api"

export type Resolution = {
  title: string
  body: string
  changed: string[]
  time: string
}

export type FeedPost = {
  id: number
  category: string
  title: string
  body: string
  time: string
  createdAt: string
  savedAt: string | null
  // 글쓴이 프로필의 관계 상태·기간(글 쓸 때 기준, 예: "솔로 · 2년"). 화면에는 displayRelationship으로 표시
  relationship: string | null
  authorGender: string
  partnerGender: string
  comments: number
  likes: number
  isMine: boolean
  isAdminAuthor: boolean
  isSaved: boolean
  isLiked: boolean
  // 탈퇴한 사람이 쓴 글 → "떠난 해방이"(회색)로 표시
  authorLeft: boolean
  // 관리자가 숨긴 글이면 숨긴 시각·이유 (글쓴이와 관리자에게만 옴)
  hiddenAt: string | null
  hiddenReason: string | null
  resolution?: Resolution
}

export type PostComment = {
  id: number
  relationship: string | null
  time: string
  text: string
  isMine: boolean
  isAuthor: boolean
  isAdminAuthor: boolean
  // 답글이면 원래 댓글 id, 일반 댓글이면 null
  parentId: number | null
  // 답글이 남아 있어서 "삭제된 댓글입니다"로 보이는 댓글
  deleted: boolean
  // 도움됐어요(댓글 공감) 수와 내가 눌렀는지
  likes: number
  isLiked: boolean
  // 탈퇴한 사람이 쓴 댓글
  authorLeft: boolean
}

export type RelationshipStatus = "솔로" | "커플" | "부부"

export type MyProfile = {
  status: RelationshipStatus | null
  relationship: string | null
  myGender: string | null
  partnerGender: string | null
}

export type PostInput = { category: string; title: string; body: string }
export type ResolutionInput = {
  title: string
  body: string
  changed: string[]
}

// 서버(lovefree-server)가 돌려주는 글·댓글 모양
type ApiPost = {
  id: number
  category: string
  title: string
  body: string
  relationship: string | null
  authorGender: string | null
  partnerGender: string | null
  likes: number
  commentCount: number
  createdAt: string
  savedAt: string | null
  isMine: boolean
  isAdminAuthor: boolean
  isLiked: boolean
  authorLeft: boolean
  hiddenAt?: string | null
  hiddenReason?: string | null
  resolution: { title: string; body: string; changed: string[]; createdAt: string } | null
}

type ApiComment = {
  id: number
  relationship: string | null
  body: string
  createdAt: string
  isMine: boolean
  isAuthor: boolean
  isAdminAuthor: boolean
  parentId: number | null
  deleted: boolean
  likes: number
  isLiked: boolean
  authorLeft: boolean
}

const MISSING = "미입력"
const DAY = 24 * 60 * 60 * 1000

export function relativeTime(iso: string) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (minutes < 1) return "방금 전"
  if (minutes < 60) return `${minutes}분 전`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}시간 전`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}일 전`
  return new Date(iso).toLocaleDateString("ko-KR")
}

function resolutionTime(postAt: string, resolutionAt: string) {
  const days = Math.floor(
    (new Date(resolutionAt).getTime() - new Date(postAt).getTime()) / DAY,
  )
  if (days < 1) return "고민 작성 당일"
  if (days < 14) return `고민 작성 ${days}일 후`
  return `고민 작성 ${Math.floor(days / 7)}주 후`
}

function toPost(row: ApiPost): FeedPost {
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    body: row.body,
    time: relativeTime(row.createdAt),
    createdAt: row.createdAt,
    savedAt: row.savedAt,
    relationship: row.relationship,
    authorGender: row.authorGender ?? MISSING,
    partnerGender: row.partnerGender ?? MISSING,
    comments: row.commentCount,
    likes: row.likes,
    isMine: row.isMine,
    isAdminAuthor: row.isAdminAuthor,
    isSaved: Boolean(row.savedAt),
    isLiked: row.isLiked,
    authorLeft: row.authorLeft ?? false,
    hiddenAt: row.hiddenAt ?? null,
    hiddenReason: row.hiddenReason ?? null,
    resolution: row.resolution
      ? {
          title: row.resolution.title,
          body: row.resolution.body,
          changed: row.resolution.changed,
          time: resolutionTime(row.createdAt, row.resolution.createdAt),
        }
      : undefined,
  }
}

type PostList = { posts: ApiPost[] }

// 로그인 상태는 계속 브라우저의 Supabase Auth가 관리
export const isSignedIn = signedIn

export async function fetchPosts() {
  const { data } = await api.get<PostList>("/api/posts")
  return data.posts.map(toPost)
}

// 띄어쓰기로 나눈 단어가 모두 포함된 글을 찾음 (서버에서 검색)
export async function searchPosts(query: string) {
  const q = query.replace(/\*/g, " ").trim()
  if (!q) return []
  const { data } = await api.get<PostList>("/api/posts", { params: { q } })
  return data.posts.map(toPost)
}

export async function fetchSavedPosts() {
  if (!(await signedIn())) return []
  const { data } = await api.get<PostList>("/api/posts/saved")
  return data.posts.map(toPost)
}

export async function fetchMyPosts() {
  if (!(await signedIn())) return []
  const { data } = await api.get<PostList>("/api/posts/mine")
  return data.posts.map(toPost)
}

export async function fetchPost(postId: string | undefined) {
  const id = Number(postId)
  if (!Number.isInteger(id) || id < 1) return null
  try {
    const { data } = await api.get<{ post: ApiPost }>(`/api/posts/${id}`)
    return toPost(data.post)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}

// 공감·저장은 여러 번 눌러도 서버가 같은 결과로 처리 (이미 있으면 그대로)
export async function savePost(postId: number) {
  await api.post(`/api/posts/${postId}/save`)
}

export async function unsavePost(postId: number) {
  await api.delete(`/api/posts/${postId}/save`)
}

export async function likePost(postId: number) {
  await api.post(`/api/posts/${postId}/like`)
}

export async function unlikePost(postId: number) {
  await api.delete(`/api/posts/${postId}/like`)
}

export async function fetchComments(postId: number): Promise<PostComment[]> {
  const { data } = await api.get<{ comments: ApiComment[] }>(`/api/posts/${postId}/comments`)
  return data.comments.map((row) => ({
    id: row.id,
    relationship: row.relationship,
    time: relativeTime(row.createdAt),
    text: row.body,
    isMine: row.isMine,
    isAuthor: row.isAuthor,
    isAdminAuthor: row.isAdminAuthor,
    parentId: row.parentId,
    deleted: row.deleted,
    likes: row.likes,
    isLiked: row.isLiked,
    authorLeft: row.authorLeft ?? false,
  }))
}

export async function likeComment(commentId: number) {
  await api.post(`/api/comments/${commentId}/like`)
}

export async function unlikeComment(commentId: number) {
  await api.delete(`/api/comments/${commentId}/like`)
}

export async function fetchMyProfile(): Promise<MyProfile | null> {
  if (!(await signedIn())) return null
  const { data } = await api.get<{ profile: MyProfile | null }>("/api/users/profile")
  return data.profile
}

export async function saveMyProfile(profile: MyProfile) {
  if (!(await signedIn())) throw new Error("로그인이 필요해요")
  await api.put("/api/users/profile", profile)
}

// 글쓴이의 관계 상태·기간·성별은 서버가 프로필에서 읽어서 함께 저장
export async function createPost(input: PostInput) {
  const { data } = await api.post<{ id: number }>("/api/posts", input)
  return data.id
}

export async function updatePost(postId: number, input: PostInput) {
  await api.put(`/api/posts/${postId}`, input)
}

export async function deletePost(postId: number) {
  await api.delete(`/api/posts/${postId}`)
}

export async function createResolution(postId: number, input: ResolutionInput) {
  await api.post(`/api/posts/${postId}/resolution`, input)
}

export async function updateResolution(postId: number, input: ResolutionInput) {
  await api.put(`/api/posts/${postId}/resolution`, input)
}

export async function deleteResolution(postId: number) {
  await api.delete(`/api/posts/${postId}/resolution`)
}

// parentId를 주면 그 댓글의 답글로 달림
export async function createComment(postId: number, body: string, parentId: number | null = null) {
  await api.post(`/api/posts/${postId}/comments`, { body, parentId })
}

// 답글이 달린 댓글은 "삭제된 댓글입니다"로 남고, 아니면 완전히 지워짐
export async function deleteComment(commentId: number) {
  await api.delete(`/api/comments/${commentId}`)
}

// ---------- 관리자: 게시글 숨기기 → 되돌리기 또는 삭제(이유 기록) ----------

export type DeletionLog = {
  id: number
  postId: number
  category: string | null
  title: string
  bodyExcerpt: string
  hiddenReason: string | null
  reason: string
  deletedAt: string
}

export async function adminHidePost(postId: number, reason: string) {
  await api.post(`/api/admin/posts/${postId}/hide`, { reason })
}

export async function adminUnhidePost(postId: number) {
  await api.delete(`/api/admin/posts/${postId}/hide`)
}

export async function adminDeletePost(postId: number, reason: string) {
  await api.post(`/api/admin/posts/${postId}/delete`, { reason })
}

export async function fetchHiddenPosts() {
  const { data } = await api.get<PostList>("/api/admin/posts/hidden")
  return data.posts.map(toPost)
}

export async function fetchDeletionLogs() {
  const { data } = await api.get<{ logs: DeletionLog[] }>("/api/admin/posts/deleted")
  return data.logs
}
