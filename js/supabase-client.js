
const SUPABASE_URL = 'https://hdnqghqhzgnpczhllzno.supabase.co';
const SUPABASE_KEY = 'sb_publishable_qeNhRrjanI2z54QD-u7Zpg_Q0c4CgBX';

// Initialize Supabase Client and expose globally
const { createClient } = window.supabase;
window.supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Helper to check connection/debug
async function checkConnection() {
    const { data, error } = await supabase.from('clients').select('count', { count: 'exact', head: true });
    if (error) {
        console.error('Supabase Connection Error:', error);
    } else {
        console.log('Supabase Connected!');
    }
}
// checkConnection();
