export function cmsEnabled() {
  const mode = process.env.NEXT_PUBLIC_CMS_MODE;
  if (mode === 'local') return process.env.NODE_ENV === 'development' && !process.env.VERCEL;
  return (
    mode === 'github' &&
    Boolean(
      process.env.KEYSTATIC_GITHUB_CLIENT_ID &&
      process.env.KEYSTATIC_GITHUB_CLIENT_SECRET &&
      process.env.KEYSTATIC_SECRET &&
      process.env.NEXT_PUBLIC_KEYSTATIC_GITHUB_APP_SLUG,
    )
  );
}
