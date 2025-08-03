//  for monogodb middleware

// import jwt from 'jsonwebtoken';
// import User from '../models/User.js';

// const protectRoute = async(req,res ,next)=>{
//   console.log("protectRoute middleware called");
//   // Check if token is provided in the request header
//   if (!req.header("Authorization")) {
//     return res.status(401).json({ message: "No Authentication token, access denied" });
//   }
//   try {
//     //get token
//     const token = req.header("Authorization").replace("Bearer ","");
//     if(!token) return res.status(401).json({message:"No Authentication token ,access denied"})

//       // verify token
//     const decoded = jwt.verify(token,process.env.JWT_SECRET)

//     //find the user
//     const user = await User.findById(decoded.userId).select("-password");
//     if(!user) return res.status(401).json({message:"Token is not valid"})
//     req.user = user;
//   next();
//   } catch (error) {
//     console.error("Authentication error : ",error);
//     res.status(401).json({message:"Token is not valid"})
//   }

// };

// export default protectRoute;

// for mysql middleware

import jwt from "jsonwebtoken";
import User from "../models/User.js";

const protectRoute = async (req, res, next) => {
  console.log("protectRoute middleware called");

  if (!req.header("Authorization")) {
    return res
      .status(401)
      .json({ message: "No Authentication token, access denied" });
  }

  try {
    const token = req.header("Authorization").replace("Bearer ", "");
    console.log("Token received:", token);
    if (!token)
      return res
        .status(401)
        .json({ message: "No Authentication token, access denied" });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log("Decoded user ID:", decoded.userId);
    // ✅ Sequelize way: find by primary key (usually 'id')
    const user = await User.findByPk(decoded.userId, {
      attributes: { exclude: ["password"] }, // excludes password from the result
    });

    if (!user) return res.status(401).json({ message: "Token is not valid" });

    req.user = user;
    next();
  } catch (error) {
    console.error("Authentication error: ", error);
    res.status(401).json({ message: "Token is not valid" });
  }
};

export default protectRoute;
