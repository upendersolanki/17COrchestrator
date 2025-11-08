const { Client } = require('pg');
require('dotenv').config();

const constituencies = [
  { no: 1, name: "Valmiki Nagar", district: "West Champaran", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 3, name: "Narkatiaganj", district: "West Champaran", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 4, name: "Bagaha", district: "West Champaran", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 6, name: "Nautan", district: "West Champaran", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 7, name: "Chanpatia", district: "West Champaran", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 8, name: "Bettiah", district: "West Champaran", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 10, name: "Raxaul", district: "East Champaran", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 14, name: "Govindganj", district: "East Champaran", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 23, name: "Riga", district: "Sitamarhi", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 24, name: "Bathnaha", district: "Sitamarhi", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 32, name: "Benipatti", district: "Madhubani", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 39, name: "Phulparas", district: "Supaul", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 43, name: "Pipra (Supaul)", district: "Supaul", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 49, name: "Araria", district: "Araria", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 52, name: "Bahadurganj", district: "Kishanganj", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 54, name: "Kishanganj", district: "Kishanganj", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 56, name: "Amour", district: "Purnia", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 58, name: "Kasba", district: "Purnia", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 59, name: "Banmankhi", district: "Purnia", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 62, name: "Purnia", district: "Purnia", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 64, name: "Kadwa", district: "Katihar", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 67, name: "Manihari (ST)", district: "Katihar", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 68, name: "Barari", district: "Katihar", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 69, name: "Korha (SC)", district: "Katihar", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 74, name: "Sonbarsha (SC)", district: "Saharsa", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 80, name: "Benipur", district: "Darbhanga", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 92, name: "Sakra (SC)", district: "Muzaffarpur", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 94, name: "Muzaffarpur", district: "Muzaffarpur", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 101, name: "Gopalganj", district: "Gopalganj", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 102, name: "Kuchaikote", district: "Gopalganj", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 125, name: "Vaishali", district: "Vaishali", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 127, name: "Raja Pakar (SC)", district: "Vaishali", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 139, name: "Rosera (SC)", district: "Samastipur", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 142, name: "Bachhwara", district: "Begusarai", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 146, name: "Begusarai", district: "Begusarai", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 149, name: "Khagaria", district: "Khagaria", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 150, name: "Beldaur", district: "Khagaria", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 155, name: "Kahalgaon", district: "Bhagalpur", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 156, name: "Bhagalpur", district: "Bhagalpur", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 157, name: "Sultanganj", district: "Bhagalpur", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 159, name: "Amarpur", district: "Banka", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 168, name: "Lakhisarai", district: "Lakhisarai", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 170, name: "Barbigha", district: "Sheikhpura", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 172, name: "Bihar Sharif", district: "Nalanda", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 176, name: "Nalanda", district: "Nalanda", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 177, name: "Harnaut", district: "Nalanda", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 183, name: "Kumhrar", district: "Patna", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 184, name: "Patna Sahib", district: "Patna", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 191, name: "Bikram", district: "Patna", state: "Bihar", election_date: "2025-11-06", start_time: "07:00", end_time: "18:00" },
  { no: 200, name: "Buxar", district: "Buxar", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 202, name: "Rajpur (SC)", district: "Buxar", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 209, name: "Kargahar", district: "Rohtas", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 212, name: "Dehri", district: "Rohtas", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 223, name: "Aurangabad", district: "Aurangabad", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 230, name: "Gaya Town", district: "Gaya", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 234, name: "Wazirganj", district: "Gaya", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 236, name: "Hisua", district: "Nawada", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 239, name: "Warisaliganj", district: "Nawada", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
  { no: 240, name: "Sikandra (SC)", district: "Jamui", state: "Bihar", election_date: "2025-11-11", start_time: "07:00", end_time: "18:00" },
];

async function migrateConstituencies() {
  // Parse DATABASE_URL or use individual env vars
  let clientConfig;
  if (process.env.DATABASE_URL) {
    clientConfig = {
      connectionString: process.env.DATABASE_URL,
    };
  } else {
    clientConfig = {
      host: process.env.DATABASE_HOST || 'localhost',
      port: parseInt(process.env.DATABASE_PORT || '5432'),
      user: process.env.DATABASE_USER || 'postgres',
      password: process.env.DATABASE_PASSWORD || 'postgres',
      database: process.env.DATABASE_NAME || 'form17c',
    };
  }

  const client = new Client(clientConfig);

  try {
    await client.connect();
    console.log('Connected to database');

    // Start transaction
    await client.query('BEGIN');

    // Step 1: Delete all existing booths (cascade will handle related records)
    console.log('\n🗑️  Deleting existing booths...');
    const deleteBoothsResult = await client.query('DELETE FROM booths');
    console.log(`   Deleted ${deleteBoothsResult.rowCount} booths`);

    // Step 2: Delete all existing ACs
    console.log('\n🗑️  Deleting existing constituencies...');
    const deleteAcsResult = await client.query('DELETE FROM acs');
    console.log(`   Deleted ${deleteAcsResult.rowCount} constituencies`);

    // Step 3: Insert new ACs
    console.log('\n📥 Inserting new constituencies...');
    let insertedCount = 0;

    for (const ac of constituencies) {
      // Calculate cutoff time: election_date + end_time
      const cutoffAt = `${ac.election_date}T${ac.end_time}:00+05:30`; // IST timezone

      await client.query(
        `INSERT INTO acs (ac_number, ac_name, district, election_date, election_start_time, election_end_time, grace_minutes, cutoff_at, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())`,
        [ac.no, ac.name, ac.district, ac.election_date, ac.start_time, ac.end_time, 5, cutoffAt]
      );
      insertedCount++;
      console.log(`   ✅ ${ac.no}. ${ac.name} (${ac.district}) - Election: ${ac.election_date}`);
    }

    // Commit transaction
    await client.query('COMMIT');

    console.log('\n✅ Migration completed successfully!');
    console.log(`   Total constituencies inserted: ${insertedCount}`);
    console.log('\n📊 Summary by Election Date:');

    const nov6 = constituencies.filter(ac => ac.election_date === '2025-11-06').length;
    const nov11 = constituencies.filter(ac => ac.election_date === '2025-11-11').length;

    console.log(`   6 Nov 2025:  ${nov6} constituencies`);
    console.log(`   11 Nov 2025: ${nov11} constituencies`);
    console.log(`   Total:       ${constituencies.length} constituencies`);

  } catch (error) {
    // Rollback on error
    await client.query('ROLLBACK');
    console.error('\n❌ Error during migration:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    await client.end();
    console.log('\n🔌 Database connection closed');
  }
}

// Run the migration
console.log('🚀 Starting constituency migration...\n');
migrateConstituencies()
  .then(() => {
    console.log('\n✨ Migration script completed');
    process.exit(0);
  })
  .catch(error => {
    console.error('\n💥 Migration script failed:', error);
    process.exit(1);
  });
