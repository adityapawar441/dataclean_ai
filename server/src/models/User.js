import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      unique: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'admin'], default: 'user', immutable: true },
    lastLogin: { type: Date, default: null },
    sessionVersion: { type: Number, default: 0, required: true },
  },
  { timestamps: true, optimisticConcurrency: true },
)

// Explicitly select public fields even when a login query included passwordHash.
userSchema.methods.publicProfile = function () {
  const { id, name, email, role, lastLogin, createdAt, updatedAt } = this
  return { id, name, email, role, lastLogin, createdAt, updatedAt }
}

export default mongoose.model('User', userSchema)
