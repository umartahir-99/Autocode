import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { setTimeout } from 'node:timers'

const derive = promisify(scrypt)

export function accounts(User) {
  const sessions = new Map()
  return {
    async register({ email, password }) {
      const salt = randomBytes(16).toString('hex')
      const hash = await derive(password, salt, 64)
      const user = await User.create({ email, passwordHash: salt + ':' + hash.toString('hex') })
      return { id: user.id, email: user.email }
    },
    async login({ email, password }) {
      const user = await User.findOne({ email }).select('+passwordHash')
      const [salt, hex] = user ? user.passwordHash.split(':') : ['missing-account', '']
      const actual = await derive(password, salt, 64)
      if (!user || !timingSafeEqual(actual, Buffer.from(hex, 'hex'))) return null
      const token = randomBytes(32).toString('base64url')
      const lifetime = 60 * 60 * 1000
      sessions.set(token, { id: user.id, expires: Date.now() + lifetime })
      setTimeout(() => sessions.delete(token), lifetime).unref()
      return { token }
    },
    owner(token) {
      const session = sessions.get(token)
      return session && session.expires > Date.now() ? session.id : null
    },
    logout(token) {
      sessions.delete(token)
    },
  }
}
