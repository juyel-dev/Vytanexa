import { NextResponse, type NextRequest } from 'next/server';
import { bodyLimitStatus } from '@/lib/body-limit';
import { LIMITS } from '@/lib/validations/limits';

/** Rejects oversized/unframed mutation bodies before any route handler reads or parses them (#213). */
export function middleware(request: NextRequest) {
  const status = bodyLimitStatus(request.method, request.headers, LIMITS.bodyBytes);
  if (status) {
    const error = status === 413 ? 'payload_too_large' : status === 411 ? 'length_required' : 'bad_request';
    return NextResponse.json({ error }, { status });
  }
  return NextResponse.next();
}

export const config = { matcher: ['/api/admin/:path*', '/api/agent/:path*'] };
