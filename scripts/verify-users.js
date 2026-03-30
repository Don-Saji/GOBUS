require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

async function verifyAllUsers() {
  console.log('Fetching all unverified users...');
  
  const { data: { users }, error } = await supabase.auth.admin.listUsers();
  
  if (error) {
    console.error('Error fetching users:', error);
    return;
  }

  const unconfirmedUsers = users.filter(u => !u.email_confirmed_at);
  console.log(`Found ${unconfirmedUsers.length} unconfirmed users.`);

  for (const user of unconfirmedUsers) {
    console.log(`Verifying user: ${user.email} (ID: ${user.id})`);
    const { error: updateError } = await supabase.auth.admin.updateUserById(user.id, {
      email_confirm: true
    });
    
    if (updateError) {
      console.error(`Failed to verify ${user.email}:`, updateError);
    } else {
      console.log(`Successfully verified ${user.email}!`);
    }
  }
  console.log('Done!');
}

verifyAllUsers();
