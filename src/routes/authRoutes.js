import express from "express";
import User from "../models/User.js";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";
import crypto from "crypto";
import { Op } from "sequelize";
import protectRoute from "../middleware/auth.middleware.js";
import cloudinary from "../lib/cloudinary.js"; // adjust path as needed
import multer from "multer";
import streamifier from "streamifier";
const storage = multer.memoryStorage();
const upload = multer({ storage });
const router = express.Router();
const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "15d" });
};

// Configure nodemailer (use your SMTP credentials)
const transporter = nodemailer.createTransport({
  host: "smtp.ethereal.email",
  port: 587,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});
// Send verification email
const sendVerificationEmail = async (email, token) => {
  const verifyUrl = `${process.env.BACKEND_URL}/verify-email?token=${token}`;
  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to: email,
    subject: "Verify your email",
    html: `<p>Click <a href="${verifyUrl}">here</a> to verify your email.</p>`,
  });
};
const sendOtpEmail = async (email, otp) => {
  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to: email,
    subject: "Your Password Reset OTP",
    html: `<p>Your OTP for password reset is: <b>${otp}</b></p>`,
  });
};

router.post("/register", async (req, res) => {
  try {
    const { email, username, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ message: "All field are required" });
    }
    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: "Password should be atleast 6 character long" });
    }
    if (username.length < 3) {
      return res
        .status(400)
        .json({ message: "Username should be atleast 3 character long" });
    }

    // Check if user already exists
    const existingEmail = await User.findOne({ where: { email } });
    if (existingEmail) {
      return res.status(400).json({ message: "Email already exists" });
    }
    const existingUsername = await User.findOne({ where: { username } });
    if (existingUsername) {
      return res.status(400).json({ message: "Username already exists" });
    }

    // Get random avatar
    const profileImage = `https://api.dicebear.com/9.x/avataaars/svg?seed=${username}`;
    const emailVerificationToken = crypto.randomBytes(32).toString("hex");

    // Save user first
    const user = await User.create({
      email,
      username,
      password,
      emailVerificationToken,
      isVerified: false,
      profileImage,
    });

    // Send verification email
    await sendVerificationEmail(email, emailVerificationToken);

    res.status(201).json({
      message:
        "Registration successful. Please check your email to verify your account.",
    });
  } catch (error) {
    console.log("Error in register route", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// router.get("/verify-email", async (req, res) => {
//   const { token } = req.query;
//   if (!token) return res.status(400).json({ message: "Invalid token" });

//   const user = await User.findOne({ where: { emailVerificationToken: token } });
//   if (!user) return res.status(400).json({ message: "Invalid or expired token" });

//   user.isVerified = true;
//   user.emailVerificationToken = null;
//   await user.save(); // Save before responding

//   res.json({ message: "Email verified successfully. You can now log in." });
// });

router.get("/verify-email", async (req, res) => {
  const { token } = req.query;
  if (!token) {
    return res.status(400).send("<h2>Invalid token.</h2>");
  }

  const user = await User.findOne({ where: { emailVerificationToken: token } });
  if (!user) {
    return res.status(400).send("<h2>Invalid or expired token.</h2>");
  }

  user.isVerified = true;
  user.emailVerificationToken = null;
  await user.save();

  res.send(`
    <h2>Email Verified Successfully ✅</h2>
    <p>You can now close this tab and log in to the application.</p>
  `);
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password)
      return res.status(400).json({ message: "All feilds are required" });

    //check if user exits
    const user = await User.findOne({ where: { email } });
    if (!user) return res.status(400).json({ message: "User does not exit" });
    if (!user.isVerified) {
      return res
        .status(403)
        .json({ message: "Please verify your email before logging in." });
    }

    // Check if password is correct
    const isPasswordCorrect = await user.comparePassword(password);
    if (!isPasswordCorrect)
      return res.status(400).json({ message: "Invalid credentials" });
    //generate token after login
    const token = generateToken(user.id);
    res.status(200).json({
      message: "login successful",
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        profileImage: user.profileImage,
        createdAt: user.createdAt,
        role: user.role, // Include role in response
      },
    });
  } catch (error) {
    console.log("Error in login route", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

const generateOTP = () =>
  Math.floor(100000 + Math.random() * 900000).toString();
// Forgot Password - Send OTP (console only)
router.post("/forgot-password", async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ message: "Email is required" });

  const user = await User.findOne({ where: { email } });
  if (!user) return res.status(404).json({ message: "Email does not exist" });

  const otp = generateOTP();
  const otpExpiry = Date.now() + 10 * 60 * 1000; // 10 minutes

  user.resetOTP = otp;
  user.resetOTPExpiry = otpExpiry;
  await user.save();

  // Send OTP to email
  await sendOtpEmail(email, otp);

  // Log OTP to console for testing
  console.log(`OTP for ${email}: ${otp}`);

  res.json({
    message: "OTP sent to your email",
  });
});

// Reset Password - Verify OTP and set new password
router.post("/reset-password", async (req, res) => {
  const { email, otp, newPassword } = req.body;
  if (!email || !otp || !newPassword)
    return res.status(400).json({ message: "All fields are required" });

  // FIX: Properly filter by email
  const user = await User.findOne({ where: { email } });

  if (!user) return res.status(404).json({ message: "Email does not exist" });

  if (
    !user.resetOTP ||
    !user.resetOTPExpiry ||
    user.resetOTP !== otp ||
    user.resetOTPExpiry < Date.now()
  ) {
    return res.status(400).json({ message: "Invalid or expired OTP" });
  }

  user.password = newPassword;
  user.resetOTP = undefined;
  user.resetOTPExpiry = undefined;
  await user.save();

  res.json({ message: "Password reset successful" });
});

// Get all users or search users by username/email
// router.get("/users",protectRoute, async (req, res) => {
//   try {
//     const { search } = req.query;
//     let where = {};

//     if (search) {
//       where = {
//         [Op.or]: [
//           { username: { [Op.like]: `%${search}%` } },
//           { email: { [Op.like]: `%${search}%` } },
//         ],
//       };
//     }

//     const users = await User.findAll({
//       where,
//       attributes: ["id", "username", "email", "profileImage", "createdAt"],
//       order: [["createdAt", "DESC"]],
//     });

//     res.json(users);
//   } catch (error) {
//     console.log("Error fetching users", error);
//     res.status(500).json({ message: "Internal server error" });
//   }
// });

// router.get("/users", protectRoute, async (req, res) => {
//   try {
//     const { search } = req.query;
//     let where = {};

//     if (search) {
//       where = {
//         [Op.or]: [
//           { username: { [Op.like]: `%${search}%` } },
//           { email: { [Op.like]: `%${search}%` } },
//         ],
//       };
//     }

//     const users = await User.findAll({
//       where,
//       attributes: ["id", "username", "email", "profileImage", "photo", "createdAt","role"], // <-- add photo here
//       order: [["createdAt", "DESC"]],
//     });

//     res.json(users);
//   } catch (error) {
//     console.log("Error fetching users", error);
//     res.status(500).json({ message: "Internal server error" });
//   }
// });

// for pagination
router.get("/users", protectRoute, async (req, res) => {
  try {
    const { search, page = 1, limit = 8 } = req.query; // Default limit: 8
    const offset = (page - 1) * limit;

    let where = {};

    if (search) {
      where = {
        [Op.or]: [
          { username: { [Op.like]: `%${search}%` } },
          { email: { [Op.like]: `%${search}%` } },
        ],
      };
    }

    const { count, rows } = await User.findAndCountAll({
      where,
      attributes: [
        "id",
        "username",
        "email",
        "profileImage",
        "photo",
        "createdAt",
        "role",
      ],
      order: [["createdAt", "DESC"]],
      offset: parseInt(offset),
      limit: parseInt(limit),
    });

    res.json({
      users: rows,
      total: count,
      currentPage: parseInt(page),
      totalPages: Math.ceil(count / limit),
    });
  } catch (error) {
    console.log("Error fetching users", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post("/resend-verification", async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ where: { email } });
  if (!user) return res.status(404).json({ message: "User not found" });
  if (user.isVerified)
    return res.status(400).json({ message: "Email already verified" });

  const token = user.emailVerificationToken;
  await sendVerificationEmail(email, token);
  res.json({ message: "Verification email resent. Please check your inbox." });
});

// Update username and photo (client only)
router.put(
  "/profile",
  protectRoute,
  upload.single("photo"),
  async (req, res) => {
    try {
      const { username } = req.body;
      const user = req.user;

      if (user.role !== "client") {
        return res
          .status(403)
          .json({ message: "Only client users can update profile." });
      }

      if (username) user.username = username;

      if (req.file) {
        const uploadStream = cloudinary.uploader.upload_stream(
          { resource_type: "image", folder: "user_photos" },
          async (error, cloudRes) => {
            if (error) throw error;
            user.photo = cloudRes.secure_url;
            await user.save();
            return res.json({
              message: "Profile updated successfully.",
              user: {
                id: user.id,
                username: user.username,
                email: user.email,
                profileImage: user.profileImage,
                photo: user.photo,
                createdAt: user.createdAt,
                role: user.role,
              },
            });
          }
        );
        streamifier.createReadStream(req.file.buffer).pipe(uploadStream);
        return;
      }

      await user.save();

      res.json({
        message: "Profile updated successfully.",
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          profileImage: user.profileImage,
          photo: user.photo,
          createdAt: user.createdAt,
          role: user.role,
        },
      });
    } catch (error) {
      console.error("Error updating profile:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  }
);

export default router;
