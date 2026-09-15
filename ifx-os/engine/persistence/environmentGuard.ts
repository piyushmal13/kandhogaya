/**
 * iFXTrades OS — Mutation Environment Guard
 * Location: /ifx-os/engine/persistence/environmentGuard.ts
 */

export type IfxEnvironment = 'test' | 'development' | 'staging' | 'production';

export class EnvironmentGuard {
  /**
   * Determine the current operational environment.
   */
  public static getEnvironment(): IfxEnvironment {
    if (process.env.IFX_TEST_MODE === 'true' || process.env.VITEST === 'true' || process.env.NODE_ENV === 'test') {
      return 'test';
    }
    if (process.env.IFX_ENVIRONMENT) {
      const env = process.env.IFX_ENVIRONMENT.toLowerCase();
      if (['test', 'development', 'staging', 'production'].includes(env)) {
        return env as IfxEnvironment;
      }
    }
    if (process.env.NODE_ENV === 'production') {
      return 'production';
    }
    return 'development';
  }

  public static isTest(): boolean {
    return this.getEnvironment() === 'test';
  }

  public static isProduction(): boolean {
    return this.getEnvironment() === 'production';
  }

  /**
   * Hard mutation guard. Throws if a test runner attempts to mutate a production database.
   */
  public static assertSafeDatabaseMutation(connectionString?: string): void {
    const env = this.getEnvironment();

    if (env === 'test') {
      // In test mode, connecting to production DB strings is strictly prohibited
      if (connectionString) {
        const isProdConn = /prod|production|aws|supabase\.co/i.test(connectionString) && !/localhost|127\.0\.0\.1|test/i.test(connectionString);
        if (isProdConn) {
          throw new Error('FATAL SECURITY VIOLATION: IFX_TEST_MODE is active but a production database connection string was provided. Mutation halted.');
        }
      }
    }

    if (env === 'production') {
      // Production database mutation requires explicit operational acknowledgment flag
      if (process.env.IFX_ALLOW_PROD_MUTATIONS !== 'true') {
        throw new Error('FATAL PROTECTION: Production database mutations are disabled by default. Set IFX_ALLOW_PROD_MUTATIONS=true to authorize.');
      }
    }
  }
}
