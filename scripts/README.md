# Utility Scripts

This directory contains utility scripts for managing the Form 17C application.

---

## 📁 Available Scripts

### Admin User Management

#### `create-admin.js`
Creates a new admin user in the database.

**Usage:**
```bash
node scripts/create-admin.js
```

**Interactive prompts for:**
- Username
- Email
- Password
- Display name

---

#### `create-admin-inline.js`
Creates an admin user with inline credentials (non-interactive).

**Usage:**
```bash
node scripts/create-admin-inline.js
```

**Edit the file to set:**
- Username
- Email
- Password

---

#### `check-admin.js`
Checks if an admin user exists and verifies credentials.

**Usage:**
```bash
node scripts/check-admin.js
```

---

#### `reset-admin-login.js`
Resets the admin password for a specific user.

**Usage:**
```bash
node scripts/reset-admin-login.js
```

**Interactive prompts for:**
- Username or email
- New password

---

#### `reset-existing-admin.js`
Updates an existing admin user's credentials.

**Usage:**
```bash
node scripts/reset-existing-admin.js
```

---

#### `update-admin-password.js`
Updates the password for an admin user.

**Usage:**
```bash
node scripts/update-admin-password.js
```

---

## 🚀 Quick Examples

### Create First Admin User

```bash
# After initial deployment
cd /path/to/form17c-production
node scripts/create-admin.js
```

### Reset Lost Password

```bash
# If admin forgot password
node scripts/reset-admin-login.js
```

### Verify Admin Exists

```bash
# Check if admin user exists
node scripts/check-admin.js
```

---

## ⚠️ Important Notes

1. **Database Connection Required**
   - All scripts require a valid `DATABASE_URL` in your `.env` file
   - Make sure the database is running

2. **Run from Project Root**
   ```bash
   # Correct
   node scripts/create-admin.js

   # Wrong
   cd scripts && node create-admin.js
   ```

3. **Password Requirements**
   - Minimum 8 characters
   - Use strong passwords in production

4. **Production Safety**
   - Be careful when running scripts in production
   - Always backup database before making changes
   - Test scripts in development first

---

## 🔒 Security

- Scripts use bcrypt for password hashing
- Passwords are never stored in plain text
- Connection uses environment variables (never hardcoded)

---

## 🛠️ Development

### Adding New Scripts

1. Create new script in `scripts/` directory
2. Use existing scripts as templates
3. Import database connection from backend
4. Add documentation to this README

### Script Template

```javascript
const { AppDataSource } = require('../backend/dist/config/database');
const { User } = require('../backend/dist/entities/User');

async function main() {
  // Initialize database connection
  await AppDataSource.initialize();

  try {
    // Your script logic here

  } finally {
    // Always close connection
    await AppDataSource.destroy();
  }
}

main().catch(console.error);
```

---

## 📚 Related Documentation

- [README.md](../README.md) - Main project documentation
- [ENV-FILES-README.md](../ENV-FILES-README.md) - Environment configuration
- [DEPLOYMENT-FROM-SCRATCH.md](../DEPLOYMENT-FROM-SCRATCH.md) - Deployment guide

---

**Last Updated:** 2025-01-08
