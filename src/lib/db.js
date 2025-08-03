// import mongoose from 'mongoose';


// export const connectDB = async () =>{
//   try{
//     const conn = await mongoose.connect(process.env.MONGO_URI)
//     console.log(`Database connected ${conn.connection.host}`)
//   }
//   catch(error)
//   {
//     console.log("error connecting to datavase");
//     process.exit(1);  //exit with failure

//   }
// }




import { Sequelize } from 'sequelize';
export const sequelize = new Sequelize(
  process.env.MYSQL_DATABASE,
  process.env.MYSQL_USER,
  process.env.MYSQL_PASSWORD,
  {
    host: process.env.MYSQL_HOST || 'localhost',
    dialect: 'mysql',
    logging: false,
  }
);

export const connectDB = async () => {
  try {
    await sequelize.authenticate();
    await sequelize.sync({ alter: true }); // This will add missing columns
    console.log('MySQL Database connected');
  } catch (error) {
    console.log('Error connecting to database:', error);
    process.exit(1);
  }
};