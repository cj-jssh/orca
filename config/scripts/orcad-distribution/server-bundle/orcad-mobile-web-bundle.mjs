import { cpSync, existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import {
  ORCAD_MOBILE_WEB_DIR,
  ORCAD_MOBILE_WEB_MANIFEST,
  orcadMobileWebAssetFilenames
} from '../../../../src/shared/remote-runtime/orcad-distribution/orcad-artifacts.ts'

const { MOBILE_WEB_BUNDLE_DIR, assertMobileWebBundleBuilt } = createRequire(import.meta.url)(
  '../../desktop-distribution/runtime-verification/verify-packaged-mobile-web-bundle.cjs'
)
const { assertNoDarkOutputOfOffSwitches } = createRequire(import.meta.url)(
  '../../../dark-build-switches.cjs'
)

/**
 * Copy the built phone page into an orcad package.
 *
 * This branch ships no mobile app, so the bundle is usually absent; the package is still valid,
 * it just cannot serve phones. A bundle that is present is still verified, so a stale or dark
 * one can never slip through.
 */
export function stageOrcadMobileWebBundle(outputDir, bundleDir = MOBILE_WEB_BUNDLE_DIR) {
  if (!existsSync(bundleDir)) {
    console.log('[orcad-mobile-web] skipped: no mobile web bundle in this build')
    return
  }
  // The release template refuses the variable itself.
  assertNoDarkOutputOfOffSwitches([bundleDir])
  assertMobileWebBundleBuilt(bundleDir)
  // The guard refuses unlisted files, so the tree is the manifest, its assets and catalogs, and a dark marker.
  cpSync(bundleDir, join(outputDir, ...ORCAD_MOBILE_WEB_DIR.split('/')), { recursive: true })
}

/** The page's asset names, or none when the package carries no page. */
export function readOrcadMobileWebAssetFilenames(packageDir) {
  const manifestPath = join(packageDir, ...ORCAD_MOBILE_WEB_MANIFEST.split('/'))
  if (!existsSync(manifestPath)) {
    return []
  }
  return orcadMobileWebAssetFilenames(readFileSync(manifestPath, 'utf8'))
}
