// import mongoose from "mongoose";
// import bcrypt from 'bcryptjs';
// const userSchema = new mongoose.Schema({
//   username:{
//     type :String,
//     required:true,
//     unique:true,
//   },
//   email:{
//     type :String,
//     required:true,
//     unique:true,
//   },
//   password:{
//     type :String,
//     required:true,
//     minlength:6
//   },
//   profileImage:{
//     type:String,
//     default:""
//   },
//   resetOTP: { type: String },
// resetOTPExpiry: { type: Date },
// },
// {timestamps:true}
// );

// //hash the password before saving to database
// userSchema.pre("save" ,async function name(next) {
//   if(!this.isModified("password")) return next();
//   const salt = await bcrypt.genSalt(10);
//   this.password = await bcrypt.hash(this.password ,salt)
//   next()
// })

// //campare password function
// // Compare password function
// userSchema.methods.comparePassword = async function (userPassword) {
//   return await bcrypt.compare(userPassword, this.password); // Fixed typo: "camparePassword" to "compare"
// };

// const User = mongoose.model("User" , userSchema);
// export default User;

import { DataTypes, Model } from "sequelize";
import { sequelize } from "../lib/db.js";
import bcrypt from "bcryptjs";

class User extends Model {
  async comparePassword(userPassword) {
    return await bcrypt.compare(userPassword, this.password);
  }
}

User.init(
  {
    username: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: {
        name: "unique_username",
        msg: "Username must be unique",
      },
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: {
        name: "unique_email",
        msg: "Email must be unique",
      },
    },
    password: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    photo: {
  type: DataTypes.STRING,
  allowNull: true, // optional
},
    profileImage: {
      type: DataTypes.STRING,
      defaultValue: "",
    },
    resetOTP: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    resetOTPExpiry: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    emailVerificationToken: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    role: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "client", // default role for new users
    },
    isVerified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  },
  {
    sequelize,
    modelName: "User",
    timestamps: true,
    hooks: {
      beforeSave: async (user) => {
        if (user.changed("password")) {
          const salt = await bcrypt.genSalt(10);
          user.password = await bcrypt.hash(user.password, salt);
        }
      },
    },
  }
);

export default User;
