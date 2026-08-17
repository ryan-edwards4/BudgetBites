"""
Shared rate limiter (IP-based, in-memory) used to throttle brute-force-prone
endpoints like login and signup. A single Limiter instance is imported
wherever a route needs `@limiter.limit(...)`.
"""
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)
