export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { campaigns } = await import('./lib/campaign');
    campaigns.resumeAll();
  }
}
