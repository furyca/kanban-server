const checkUser = (req, res, next) => {  
  const authPaths = ["/login", "/signup"];
  const loggedIn = !!req.session.userID;
  const authPath = authPaths.includes(req.path);
  
  if (authPath && loggedIn) {
    //login and logged in
    return res.send({ redirect: "/dashboard" });
  } else if (!authPath && !loggedIn) {
    //dashboard and logged out
    return res.send({ redirect: "/login" });
  }
  next();
};

export default checkUser;
