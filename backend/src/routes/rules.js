import { Router } from 'express'
import { RULE_CATALOG } from '../lib/rules.js'

export function createRulesRouter() {
  const router = Router()
  router.get('/', (_req, res) => {
    res.json({ rules: RULE_CATALOG })
  })
  return router
}
