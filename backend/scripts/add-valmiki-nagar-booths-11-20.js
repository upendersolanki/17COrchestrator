const { Client } = require('pg');

const booths = [
  'Panchayat Bhavan, Tanki Bajar Purbi Bhag',
  'Panchayat Bhavan, Tanki Bajar Paschim Bhag',
  'Bal Vidya Kendra Madhya Vidyalay, Balmikinagar',
  'Madhya Vidyalay Valmikinagar Uttari Bhag Ka Baya Bhag',
  'Madhya Vidyalay Valmikinagar Uttari Bhag ka Dayan Bhag',
  'Madhya Vidyalay Valmikinagar Dhakshini Bhag',
  'Uchcha Vidyalay Balmikinagar',
  'Ukramit Madhya Vidyalay, Daruavari',
  'Prathamik Vidyalay, Santapur',
  'Utkramit Madhya Vidyalay Sohariya purv bhag'
];

async function addBooths() {
  const client = new Client({
    connectionString: 'postgresql://form17c_user:form17c_dev_password@localhost:5432/form17c'
  });

  try {
    await client.connect();
    console.log('Connected to database');

    // Find Valmiki Nagar AC
    const acResult = await client.query(
      'SELECT id, ac_number, ac_name FROM acs WHERE ac_name ILIKE $1',
      ['%Valmiki Nagar%']
    );

    if (acResult.rows.length === 0) {
      console.error('Valmiki Nagar AC not found!');
      return;
    }

    const ac = acResult.rows[0];
    console.log(`\nFound AC: ${ac.ac_number} - ${ac.ac_name} (ID: ${ac.id})`);

    // Get current max booth number for this AC
    const maxBoothResult = await client.query(
      'SELECT MAX(booth_number) as max_booth_number FROM booths WHERE ac_id = $1',
      [ac.id]
    );

    let startBoothNumber = 11;
    if (maxBoothResult.rows[0].max_booth_number) {
      const currentMax = maxBoothResult.rows[0].max_booth_number;
      console.log(`\nCurrent max booth number: ${currentMax}`);
      if (currentMax >= 11) {
        startBoothNumber = currentMax + 1;
        console.log(`Starting from booth number: ${startBoothNumber}`);
      } else {
        console.log(`Starting from booth number: ${startBoothNumber}`);
      }
    } else {
      console.log('\nNo existing booths, starting from booth number 11');
    }

    console.log('\nCreating booths...');
    let created = 0;

    for (let i = 0; i < booths.length; i++) {
      const boothNumber = startBoothNumber + i;
      const boothUid = `${String(ac.ac_number).padStart(2, '0')}-${String(boothNumber).padStart(3, '0')}`;
      const boothName = booths[i];

      try {
        await client.query(
          `INSERT INTO booths (booth_uid, booth_number, booth_name, ac_id, created_at, updated_at)
           VALUES ($1, $2, $3, $4, NOW(), NOW())`,
          [boothUid, boothNumber, boothName, ac.id]
        );

        console.log(`  ✓ Created booth ${boothUid}: ${boothName}`);
        created++;
      } catch (err) {
        if (err.code === '23505') {
          console.log(`  ⚠ Booth ${boothUid} already exists, skipping`);
        } else {
          console.error(`  ✗ Error creating booth ${boothUid}:`, err.message);
        }
      }
    }

    console.log(`\n✓ Successfully created ${created} out of ${booths.length} booths for ${ac.ac_name}`);

  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await client.end();
  }
}

addBooths();
