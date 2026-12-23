import { createRemoteJWKSet, jwtVerify } from "jose";
import { Response, NextFunction } from "express";
import { User } from "../models/User";

const JWKS = createRemoteJWKSet(
  new URL(`${process.env.AUTH_URL}/api/auth/jwks`)
);

export const verifyJWT = async (req: any, res: Response, next: NextFunction) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer "))
      return res.status(401).json({ success: false, message: "Unauthorized: token missing" });

    const { payload } = await jwtVerify(header.split(" ")[1], JWKS);

    const dbUser: any = await User.findOne({ email: payload.email }).lean();
    if (!dbUser || dbUser.isActive === false)
      return res.status(403).json({ success: false, message: "Account inactive or not found" });

    req.user = { id: String(dbUser._id), email: dbUser.email, role: dbUser.role };
    next();
  } catch {
    res.status(401).json({ success: false, message: "Invalid or expired token" });
  }
};

export const requireRole =
  (...roles: string[]) =>
  (req: any, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role))
      return res.status(403).json({ success: false, message: "Forbidden: access denied" });
    next();
  };