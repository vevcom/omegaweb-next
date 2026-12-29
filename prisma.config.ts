import 'dotenv/config'
import { schemaPrisma8Reads } from './src/prisma/prisma8/readableSchema'
import { definePrismaConfig } from 'prisma/config'
import { defineConfig, postgres18, postgresDriver, prisma7Schema } from '@prisma/orm-postgres/config'

export default definePrismaConfig({
    skills: { check: false },
    orm: defineConfig({
        contract: prisma7Schema(schemaPrisma8Reads(), {
            requiredCapabilities: [...postgres18, ...postgresDriver],
        }),
        output: './generated/prisma8',
        db: { connection: process.env.DB_URI },
    }),
})
